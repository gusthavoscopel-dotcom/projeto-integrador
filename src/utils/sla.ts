import type { Ticket } from '@/types';
import { TICKET_PRIORITY } from './meta';
import { formatDuration } from './format';

export type SlaState = 'ok' | 'warning' | 'breached' | 'met' | 'missed';

export interface SlaInfo {
  state: SlaState;
  label: string;
  deadline: Date;
  hours: number;
}

/** Situação do prazo de atendimento conforme a prioridade do chamado. */
export function slaInfo(ticket: Ticket, now = new Date()): SlaInfo {
  const hours = TICKET_PRIORITY[ticket.priority].slaHours;
  const created = new Date(ticket.createdAt).getTime();
  const deadline = new Date(created + hours * 3_600_000);

  if (ticket.resolvedAt) {
    const took = (new Date(ticket.resolvedAt).getTime() - created) / 3_600_000;
    return took <= hours
      ? { state: 'met', label: `Resolvido em ${formatDuration(took)}, dentro do prazo`, deadline, hours }
      : { state: 'missed', label: `Resolvido em ${formatDuration(took)}, fora do prazo`, deadline, hours };
  }

  const left = (deadline.getTime() - now.getTime()) / 3_600_000;
  if (left < 0) return { state: 'breached', label: `Prazo vencido há ${formatDuration(-left)}`, deadline, hours };
  if (left < hours * 0.25) return { state: 'warning', label: `Vence em ${formatDuration(left)}`, deadline, hours };
  return { state: 'ok', label: `Vence em ${formatDuration(left)}`, deadline, hours };
}

export const SLA_TONE: Record<SlaState, 'green' | 'amber' | 'red' | 'slate'> = {
  ok: 'slate',
  warning: 'amber',
  breached: 'red',
  met: 'green',
  missed: 'amber',
};
