import type {
  Paginated,
  SessionUser,
  Ticket,
  TicketEvent,
  TicketFilters,
  TicketInput,
  TicketStatus,
  TicketView,
} from '@/types';
import { normalize } from '@/utils/format';
import { PRIORITY_ORDER, TICKET_STATUS } from '@/utils/meta';
import { isActive } from '@/utils/metrics';
import { hasErrors } from '@/utils/validators';
import { ApiError, paginate, simulate as mockSimulate, http } from './api';
import { db, technicianIds } from './db';
import { notificationService } from './notificationService';
import { canTransition } from './ticketRules';
import { validateTicket } from './validation';

// No modo local usamos SQLite; os testes e o build demo continuam simulados.
const usarSQLite = import.meta.env.DEV && import.meta.env.MODE !== 'test';
let fila: Promise<unknown> = Promise.resolve();

// Atualiza o cache sem disparar outra consulta (evita loops de carregamento).
export async function atualizarChamados() {
  if (usarSQLite) db.tickets.replace(await http<Ticket[]>('/tickets'), false);
}

function simulate<T>(operation: () => T | Promise<T>): Promise<T> {
  if (!usarSQLite) return mockSimulate(() => undefined).then(operation).then(v => structuredClone(v));
  const tarefa = fila.then(async () => {
    await atualizarChamados();
    return operation();
  });
  fila = tarefa.catch(() => undefined);
  return tarefa;
}

export type TicketSort = 'recentes' | 'antigos' | 'prioridade';

function person(id?: string) {
  const e = id ? db.employees.get(id) : undefined;
  return e ? { id: e.id, name: e.name, role: e.role, avatarUrl: e.avatarUrl } : undefined;
}

function toView(t: Ticket): TicketView {
  const d = db.departments.get(t.departmentId);
  const eq = t.equipmentId ? db.equipment.get(t.equipmentId) : undefined;
  return {
    ...t,
    requester: person(t.requesterId),
    technician: person(t.technicianId),
    department: d ? { id: d.id, name: d.name, code: d.code } : undefined,
    equipment: eq ? { id: eq.id, name: eq.name, assetTag: eq.assetTag } : undefined,
  };
}

function applyFilters(list: Ticket[], f: TicketFilters = {}) {
  const q = f.search ? normalize(f.search.trim()) : '';
  return list.filter((t) => {
    if (f.status === 'ativos' ? !isActive(t.status) : f.status && t.status !== f.status) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (f.category && t.category !== f.category) return false;
    if (f.requesterId && t.requesterId !== f.requesterId) return false;
    if (f.technicianId && t.technicianId !== f.technicianId) return false;
    if (f.departmentId && t.departmentId !== f.departmentId) return false;
    if (q) {
      const requester = db.employees.get(t.requesterId)?.name ?? '';
      const haystack = normalize(`${t.number} ${t.title} ${requester}`);
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function sortTickets(list: Ticket[], sort: TicketSort) {
  const copy = [...list];
  if (sort === 'antigos') return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  if (sort === 'prioridade')
    return copy.sort(
      (a, b) =>
        PRIORITY_ORDER.indexOf(b.priority) - PRIORITY_ORDER.indexOf(a.priority) || b.createdAt.localeCompare(a.createdAt),
    );
  return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function nextNumber(): string {
  const year = new Date().getFullYear();
  const max = Math.max(0, ...db.tickets.all().map((t) => Number(t.number.split('-')[2]) || 0));
  return `CH-${year}-${String(max + 1).padStart(4, '0')}`;
}

function event(type: TicketEvent['type'], actor: SessionUser, extra: Partial<TicketEvent> = {}): TicketEvent {
  return {
    id: `ev-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    type,
    authorId: actor.employeeId,
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

async function mutate(id: string, actor: SessionUser, change: (t: Ticket) => Ticket): Promise<TicketView> {
  const current = db.tickets.get(id);
  if (!current) throw new ApiError('Chamado não encontrado.', 404);
  if (current.status === 'encerrado') throw new ApiError('Este chamado já foi encerrado e não aceita alterações.', 409);
  let next = change(structuredClone(current));
  next.updatedAt = new Date().toISOString();
  if (usarSQLite) {
    next = await http<Ticket>(`/tickets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ ...next, _previousUpdatedAt: current.updatedAt }),
    });
  }
  db.tickets.update(id, () => next);

  // Avisa o solicitante quando outra pessoa mexe no chamado
  if (actor.employeeId !== next.requesterId) {
    notificationService.push({
      title: `Atualização em ${next.number}`,
      description: `${next.title} — ${TICKET_STATUS[next.status].label}`,
      link: `/chamados/${next.id}`,
      kind: 'ticket',
      audience: ['funcionario', 'tecnico', 'admin'],
      employeeId: next.requesterId,
    });
  }
  return toView(next);
}

export const ticketService = {
  /** TODO(API): GET /tickets?search=&status=&priority=&page=&pageSize=&sort= */
  list(filters: TicketFilters, page = 1, pageSize = 10, sort: TicketSort = 'recentes'): Promise<Paginated<TicketView>> {
    return simulate(() => {
      const result = paginate(sortTickets(applyFilters(db.tickets.all(), filters), sort), page, pageSize);
      return { ...result, items: result.items.map(toView) };
    });
  },

  /** TODO(API): GET /tickets?all=true — usado por indicadores e listas curtas */
  listAll(filters: TicketFilters = {}): Promise<TicketView[]> {
    return simulate(() => sortTickets(applyFilters(db.tickets.all(), filters), 'recentes').map(toView));
  },

  /** TODO(API): GET /tickets/counts — contagem por status para as abas e filtros */
  countByStatus(filters: TicketFilters = {}): Promise<Record<TicketStatus | 'todos', number>> {
    return simulate(() => {
      const list = applyFilters(db.tickets.all(), { ...filters, status: undefined });
      const out = { todos: list.length } as Record<TicketStatus | 'todos', number>;
      (Object.keys(TICKET_STATUS) as TicketStatus[]).forEach((s) => (out[s] = list.filter((t) => t.status === s).length));
      return out;
    });
  },

  /** TODO(API): GET /tickets/:id */
  getById(id: string): Promise<TicketView> {
    return simulate(() => {
      const t = db.tickets.get(id);
      if (!t) throw new ApiError('Chamado não encontrado.', 404);
      return toView(t);
    });
  },

  /** TODO(API): POST /tickets (multipart/form-data quando houver anexos) */
  create(input: TicketInput, actor: SessionUser): Promise<TicketView> {
    return simulate(async () => {
      const errors = validateTicket(input);
      if (hasErrors(errors)) throw new ApiError(Object.values(errors)[0]!, 422);
      const category = db.categories.get(input.category);
      if (!category || !category.active) throw new ApiError('Selecione uma categoria válida.', 422);
      const now = new Date().toISOString();
      let ticket: Ticket = {
        ...input,
        title: input.title.trim(),
        description: input.description.trim(),
        id: `tkt-${Date.now().toString(36)}`,
        number: nextNumber(),
        requesterId: actor.employeeId,
        status: 'aberto',
        createdAt: now,
        updatedAt: now,
        timeline: [event('created', actor, { message: 'Chamado registrado pelo solicitante.' })],
      };
      if (usarSQLite) {
        ticket = await http<Ticket>('/tickets', {
          method: 'POST', body: JSON.stringify(ticket),
        });
      }
      db.tickets.insert(ticket);
      notificationService.push({
        title: `Novo chamado ${ticket.number}`,
        description: `${actor.name}: ${ticket.title}`,
        link: `/chamados/${ticket.id}`,
        kind: 'ticket',
        audience: ['admin', 'tecnico'],
      });
      return toView(ticket);
    });
  },

  /** TODO(API): POST /tickets/:id/assign — técnico assume o atendimento */
  assume(id: string, actor: SessionUser): Promise<TicketView> {
    return simulate(() =>
      mutate(id, actor, (t) => {
        const previous = t.technicianId;
        t.technicianId = actor.employeeId;
        t.firstResponseAt ??= new Date().toISOString();
        t.timeline.push(
          event('assigned', actor, {
            message: previous ? 'Atendimento transferido para este técnico.' : 'Atendimento assumido.',
          }),
        );
        if (t.status === 'aberto') {
          t.timeline.push(event('status_changed', actor, { from: 'aberto', to: 'em_atendimento' }));
          t.status = 'em_atendimento';
        }
        return t;
      }),
    );
  },

  /** TODO(API): POST /tickets/:id/assign { technicianId } — administrador atribui a um técnico (RF07) */
  assign(id: string, technicianId: string, actor: SessionUser): Promise<TicketView> {
    return simulate(() => {
      if (!technicianIds().includes(technicianId)) throw new ApiError('Selecione um técnico com conta ativa.', 422);
      return mutate(id, actor, (t) => {
        if (t.technicianId === technicianId) throw new ApiError('Este técnico já é o responsável pelo chamado.', 409);
        const name = db.employees.get(technicianId)?.name ?? 'técnico';
        t.timeline.push(event('assigned', actor, { message: `Chamado atribuído a ${name}.`, to: technicianId }));
        t.technicianId = technicianId;
        t.firstResponseAt ??= new Date().toISOString();
        if (t.status === 'aberto') {
          t.timeline.push(event('status_changed', actor, { from: 'aberto', to: 'em_atendimento' }));
          t.status = 'em_atendimento';
        }
        notificationService.push({
          title: `Chamado ${t.number} atribuído a você`,
          description: t.title,
          link: `/chamados/${t.id}`,
          kind: 'ticket',
          audience: ['tecnico', 'admin'],
          employeeId: technicianId,
        });
        return t;
      });
    });
  },

  /** TODO(API): PATCH /tickets/:id/status */
  changeStatus(id: string, to: TicketStatus, actor: SessionUser, note?: string): Promise<TicketView> {
    return simulate(() =>
      mutate(id, actor, (t) => {
        if (!canTransition(t.status, to))
          throw new ApiError(`Não é possível mudar de "${TICKET_STATUS[t.status].label}" para "${TICKET_STATUS[to].label}".`, 409);
        if (to === 'resolvido' && !t.solution) throw new ApiError('Informe a solução aplicada antes de marcar como resolvido.', 422);
        t.timeline.push(event('status_changed', actor, { from: t.status, to, message: note?.trim() || undefined }));
        if (t.status === 'resolvido' && to !== 'encerrado') t.resolvedAt = undefined; // reaberto
        t.status = to;
        if (to === 'resolvido') t.resolvedAt ??= new Date().toISOString();
        if (to === 'encerrado') t.closedAt ??= new Date().toISOString();
        return t;
      }),
    );
  },

  /** TODO(API): POST /tickets/:id/comments */
  addComment(id: string, message: string, actor: SessionUser): Promise<TicketView> {
    return simulate(() => {
      if (message.trim().length < 3) throw new ApiError('Escreva a observação antes de enviar.', 422);
      return mutate(id, actor, (t) => {
        t.timeline.push(event('comment', actor, { message: message.trim() }));
        return t;
      });
    });
  },

  /** TODO(API): PUT /tickets/:id/diagnosis */
  saveDiagnosis(id: string, text: string, actor: SessionUser): Promise<TicketView> {
    return simulate(() => {
      if (text.trim().length < 10) throw new ApiError('Descreva o diagnóstico com pelo menos 10 caracteres.', 422);
      return mutate(id, actor, (t) => {
        t.diagnosis = text.trim();
        t.timeline.push(event('diagnosis', actor, { message: t.diagnosis }));
        return t;
      });
    });
  },

  /** TODO(API): PUT /tickets/:id/solution — registra a solução e marca como resolvido */
  saveSolution(id: string, text: string, actor: SessionUser): Promise<TicketView> {
    return simulate(() => {
      if (text.trim().length < 10) throw new ApiError('Descreva a solução com pelo menos 10 caracteres.', 422);
      return mutate(id, actor, (t) => {
        t.solution = text.trim();
        t.timeline.push(event('solution', actor, { message: t.solution }));
        if (t.status !== 'resolvido') {
          t.timeline.push(event('status_changed', actor, { from: t.status, to: 'resolvido' }));
          t.status = 'resolvido';
          t.resolvedAt = new Date().toISOString();
        }
        return t;
      });
    });
  },

  /** TODO(API): POST /tickets/:id/close */
  close(id: string, actor: SessionUser, message?: string): Promise<TicketView> {
    return simulate(() =>
      mutate(id, actor, (t) => {
        if (!t.solution) throw new ApiError('Registre a solução aplicada antes de encerrar o atendimento.', 422);
        t.timeline.push(event('closed', actor, { message: message?.trim() || 'Atendimento encerrado.' }));
        t.status = 'encerrado';
        t.closedAt = new Date().toISOString();
        t.resolvedAt ??= t.closedAt;
        return t;
      }),
    );
  },
};