import {
  ArrowRightLeft,
  CheckCircle2,
  CircleDot,
  Lock,
  MessageSquare,
  Stethoscope,
  UserCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { TicketEvent, TicketEventType, TicketStatus } from '@/types';
import { formatDateTime, formatRelative } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Tooltip } from '@/components/ui';
import { StatusBadge } from './TicketBadges';

const EVENT: Record<TicketEventType, { icon: LucideIcon; verb: string; color: string }> = {
  created: { icon: CircleDot, verb: 'abriu o chamado', color: 'text-brand-600 bg-brand-50 border-brand-200' },
  assigned: { icon: UserCheck, verb: 'assumiu o atendimento', color: 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:border-amber-400/20' },
  status_changed: { icon: ArrowRightLeft, verb: 'alterou o status', color: 'text-muted bg-subtle border-line' },
  comment: { icon: MessageSquare, verb: 'adicionou uma observação', color: 'text-muted bg-subtle border-line' },
  diagnosis: { icon: Stethoscope, verb: 'registrou o diagnóstico', color: 'text-violet-700 bg-violet-50 border-violet-200 dark:bg-violet-400/10 dark:text-violet-300 dark:border-violet-400/20' },
  solution: { icon: Wrench, verb: 'informou a solução aplicada', color: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:border-emerald-400/20' },
  closed: { icon: Lock, verb: 'encerrou o atendimento', color: 'text-slate-700 bg-slate-100 border-slate-200 dark:bg-slate-400/10 dark:text-slate-300 dark:border-slate-400/20' },
  priority_changed: { icon: CheckCircle2, verb: 'alterou a prioridade', color: 'text-muted bg-subtle border-line' },
};

interface TimelineProps {
  events: TicketEvent[];
  authorName: (id: string) => string;
}

/** Linha do tempo com todas as atualizações do chamado (mais recentes no topo). */
export function TicketTimeline({ events, authorName }: TimelineProps) {
  const ordered = [...events].reverse();
  return (
    <ol className="relative">
      {ordered.map((e, i) => {
        const meta = EVENT[e.type];
        const Icon = meta.icon;
        const boxed = e.type === 'comment' || e.type === 'diagnosis' || e.type === 'solution';
        return (
          <li key={e.id} className="relative flex gap-3 pb-6 last:pb-0">
            {i < ordered.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-28px)] w-px bg-line" aria-hidden />}
            <span className={cn('relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border', meta.color)}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm text-ink-2">
                <span className="font-semibold text-ink">{e.authorName ?? authorName(e.authorId)}</span>{' '}
                {e.type === 'assigned' && e.to ? <>atribuiu o chamado a <span className="font-semibold text-ink">{e.toName ?? authorName(e.to)}</span></> : meta.verb}
                {e.type === 'status_changed' && e.to && (
                  <span className="ml-1.5 inline-flex flex-wrap items-center gap-1.5 align-middle">
                    {e.from && <StatusBadge status={e.from as TicketStatus} />}
                    <span className="text-faint">para</span>
                    <StatusBadge status={e.to as TicketStatus} />
                  </span>
                )}
              </p>
              <Tooltip content={formatDateTime(e.createdAt)}>
                <span className="mt-0.5 block text-xs text-faint">{formatRelative(e.createdAt)}</span>
              </Tooltip>
              {e.message && e.type !== 'created' && e.type !== 'assigned' && (
                <p
                  className={cn(
                    'mt-2 whitespace-pre-line text-base text-ink-2',
                    boxed && 'rounded-md border border-line bg-subtle/50 px-3 py-2',
                  )}
                >
                  {e.message}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

