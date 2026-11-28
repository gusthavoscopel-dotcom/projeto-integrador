import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { Ticket, TicketStatus } from '@/types';
import { STATUS_FLOW, TICKET_STATUS } from '@/utils/meta';
import { toneDot } from '@/components/ui';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

/**
 * Fluxo dos chamados: as cinco etapas do ciclo de vida lado a lado,
 * com a quantidade em cada uma. É a assinatura visual do sistema —
 * o mesmo desenho aparece no detalhe do chamado como linha de progresso.
 */
export function StatusFlow({ counts, linkTo }: { counts: Record<TicketStatus, number>; linkTo?: (s: TicketStatus) => string }) {
  const total = STATUS_FLOW.reduce((acc, s) => acc + counts[s], 0) || 1;
  const max = Math.max(...STATUS_FLOW.map((s) => counts[s]), 1);

  return (
    <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
      {STATUS_FLOW.map((status, i) => {
        const meta = TICKET_STATUS[status];
        const value = counts[status];
        const inner = (
          <>
            <div className="flex items-center gap-2">
              <span className="num flex h-5 w-5 items-center justify-center rounded-full border border-line text-2xs font-semibold text-muted">
                {i + 1}
              </span>
              <span className="text-sm font-medium text-ink-2">{meta.label}</span>
            </div>
            <p className="num mt-3 text-3xl font-semibold tracking-[-0.03em] text-ink">{formatNumber(value)}</p>
            <p className="mt-0.5 text-xs text-muted">{meta.description}</p>
            <div className="mt-3 h-1 rounded-full bg-subtle" aria-hidden>
              <div className={cn('h-full rounded-full', toneDot(meta.tone))} style={{ width: `${Math.max(3, (value / max) * 100)}%` }} />
            </div>
            <span className="sr-only">{Math.round((value / total) * 100)}% do total</span>
          </>
        );
        return (
          <li key={status} className={cn('bg-surface', i === 4 && 'col-span-2 sm:col-span-1')}>
            {linkTo ? (
              <Link to={linkTo(status)} className="focus-ring block h-full p-4 transition-colors hover:bg-subtle/60">
                {inner}
              </Link>
            ) : (
              <div className="p-4">{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Linha de progresso do ciclo de vida para um chamado específico. */
export function TicketProgress({ ticket }: { ticket: Ticket }) {
  const visited = new Set<TicketStatus>(['aberto']);
  ticket.timeline.forEach((e) => e.type === 'status_changed' && e.to && visited.add(e.to as TicketStatus));
  visited.add(ticket.status);
  const currentIndex = STATUS_FLOW.indexOf(ticket.status);

  return (
    <ol className="flex items-start" aria-label="Etapas do chamado">
      {STATUS_FLOW.map((status, i) => {
        const meta = TICKET_STATUS[status];
        const done = i < currentIndex && (visited.has(status) || status !== 'em_analise');
        const skipped = i < currentIndex && !visited.has(status);
        const current = i === currentIndex;
        return (
          <li key={status} className="flex flex-1 flex-col items-center text-center last:flex-none sm:last:flex-1">
            <div className="flex w-full items-center">
              <div className={cn('h-px flex-1', i === 0 ? 'bg-transparent' : i <= currentIndex ? 'bg-brand-500' : 'bg-line')} />
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-2xs font-semibold',
                  current && 'border-brand-600 bg-brand-600 text-white ring-4 ring-brand-100',
                  done && !skipped && 'border-brand-500 bg-brand-50 text-brand-700',
                  skipped && 'border-dashed border-line-strong bg-surface text-faint',
                  !current && !done && !skipped && 'border-line bg-surface text-faint',
                )}
                aria-current={current ? 'step' : undefined}
              >
                {done && !skipped ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
              </span>
              <div className={cn('h-px flex-1', i === STATUS_FLOW.length - 1 ? 'bg-transparent' : i < currentIndex ? 'bg-brand-500' : 'bg-line')} />
            </div>
            <span className={cn('mt-2 hidden px-1 text-xs sm:block', current ? 'font-semibold text-ink' : 'text-muted')}>
              {meta.label}
              {skipped && <span className="block text-2xs text-faint">não utilizada</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
