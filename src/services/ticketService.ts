import type { Paginated, SessionUser, TicketFilters, TicketInput, TicketStatus, TicketView } from '@/types';
import { http, qs } from './api';
import { invalidate } from './storage';

export type TicketSort = 'recentes' | 'antigos' | 'prioridade';

/** Ações mudam chamados e geram notificações: avisa as duas listas. */
async function act(path: string, method: string, json?: unknown): Promise<TicketView> {
  const r = await http<TicketView>(path, { method, json });
  invalidate('tickets', 'notifications');
  return r;
}

// O parâmetro `actor` é mantido por compatibilidade: o servidor usa o usuário do token.
export const ticketService = {
  list: (f: TicketFilters, page = 1, pageSize = 10, sort: TicketSort = 'recentes') =>
    http<Paginated<TicketView>>(`/tickets${qs({ ...f, page, pageSize, sort })}`),
  listAll: (f: TicketFilters = {}) => http<TicketView[]>(`/tickets${qs({ ...f, all: 1 })}`),
  countByStatus: (f: TicketFilters = {}) =>
    http<Record<TicketStatus | 'todos', number>>(`/tickets/counts${qs({ ...f, status: undefined })}`),
  getById: (id: string) => http<TicketView>(`/tickets/${id}`),
  create: (input: TicketInput, _actor?: SessionUser) => act('/tickets', 'POST', input),
  assume: (id: string, _actor?: SessionUser) => act(`/tickets/${id}/assume`, 'POST'),
  assign: (id: string, technicianId: string, _actor?: SessionUser) => act(`/tickets/${id}/assign`, 'POST', { technicianId }),
  changeStatus: (id: string, status: TicketStatus, _actor?: SessionUser, note?: string) =>
    act(`/tickets/${id}/status`, 'PATCH', { status, note }),
  addComment: (id: string, text: string, _actor?: SessionUser) => act(`/tickets/${id}/comments`, 'POST', { text }),
  saveDiagnosis: (id: string, text: string, _actor?: SessionUser) => act(`/tickets/${id}/diagnosis`, 'PUT', { text }),
  saveSolution: (id: string, text: string, _actor?: SessionUser) => act(`/tickets/${id}/solution`, 'PUT', { text }),
  close: (id: string, _actor?: SessionUser) => act(`/tickets/${id}/close`, 'POST'),
};
