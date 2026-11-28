/**
 * Regras de negócio do ciclo de vida do chamado.
 * Ficam fora dos componentes para que front-end e back-end sigam o mesmo fluxo.
 */
import type { SessionUser, Ticket, TicketStatus } from '@/types';

export const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  aberto: ['em_atendimento', 'em_analise'],
  em_atendimento: ['em_analise', 'resolvido'],
  em_analise: ['em_atendimento', 'resolvido'],
  resolvido: ['em_atendimento', 'encerrado'],
  encerrado: [],
};

export const canTransition = (from: TicketStatus, to: TicketStatus) => ALLOWED_TRANSITIONS[from].includes(to);

export interface TicketActions {
  isRequester: boolean;
  isAssignee: boolean;
  canAssume: boolean;
  canChangeStatus: boolean;
  canComment: boolean;
  canDiagnose: boolean;
  canSolve: boolean;
  canClose: boolean;
  /** Administrador pode atribuir o chamado a qualquer técnico (RF07). */
  canAssignOther: boolean;
  nextStatuses: TicketStatus[];
}

/** O que o usuário atual pode fazer neste chamado. */
export function getTicketActions(ticket: Ticket, user: SessionUser): TicketActions {
  const staff = user.role === 'admin' || user.role === 'tecnico';
  const isRequester = ticket.requesterId === user.employeeId;
  const isAssignee = ticket.technicianId === user.employeeId;
  const finished = ticket.status === 'encerrado';
  const canWork = staff && !finished && (isAssignee || user.role === 'admin');

  return {
    isRequester,
    isAssignee,
    canAssume: staff && !finished && !isAssignee && (ticket.status === 'aberto' || !ticket.technicianId || user.role === 'admin'),
    canChangeStatus: canWork && !!ticket.technicianId,
    canComment: !finished && (staff || isRequester),
    canDiagnose: canWork && !!ticket.technicianId,
    canSolve: canWork && !!ticket.technicianId && ticket.status !== 'resolvido',
    canClose: canWork && ticket.status === 'resolvido',
    canAssignOther: user.role === 'admin' && !finished,
    nextStatuses: ALLOWED_TRANSITIONS[ticket.status].filter((s) => s !== 'encerrado' && s !== 'resolvido'),
  };
}
