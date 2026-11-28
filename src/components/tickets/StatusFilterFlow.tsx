import { ChevronRight } from 'lucide-react';
import type { TicketStatus } from '@/types';
import { STATUS_FLOW, TICKET_STATUS } from '@/utils/meta';
import { cn } from '@/utils/cn';
import { Skeleton, toneDot } from '@/components/ui';

type Value = TicketStatus | 'todos';

interface Props {
  value: Value;
  onChange: (v: Value) => void;
  counts?: Record<TicketStatus | 'todos', number>;
}

/**
 * Filtro de status desenhado como o fluxo do chamado: cada etapa mostra
 * quantos chamados estão nela, na ordem real do atendimento.
 */
export function StatusFilterFlow({ value, onChange, counts }: Props) {
  const items: { key: Value; label: string; step?: number }[] = [
    { key: 'todos', label: 'Todos' },
    ...STATUS_FLOW.map((s, i) => ({ key: s as Value, label: TICKET_STATUS[s].label, step: i + 1 })),
  ];

  return (
    <div role="radiogroup" aria-label="Filtrar por status" className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-6">
      {items.map((item) => {
        const active = value === item.key;
        const count = counts?.[item.key];
        return (
          <button
            key={item.key}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(item.key)}
            className={cn(
              'focus-ring relative flex flex-col items-start px-4 pb-3 pt-3 text-left transition-colors',
              active ? 'bg-brand-50' : 'bg-surface hover:bg-subtle/70',
            )}
          >
            {active && <span className="absolute inset-x-0 top-0 h-0.5 bg-brand-600" />}
            <span className="flex w-full items-center gap-1.5 text-sm">
              {item.key !== 'todos' && <span className={cn('h-1.5 w-1.5 rounded-full', toneDot(TICKET_STATUS[item.key as TicketStatus].tone))} />}
              <span className={cn('truncate', active ? 'font-semibold text-ink' : 'font-medium text-ink-2')}>{item.label}</span>
              {item.step && item.step < 5 && <ChevronRight className="ml-auto hidden h-3.5 w-3.5 shrink-0 text-faint sm:block" aria-hidden />}
            </span>
            {count === undefined ? (
              <Skeleton className="mt-1.5 h-6 w-8" />
            ) : (
              <span className={cn('num mt-1 text-xl font-semibold leading-tight tracking-[-0.02em]', active ? 'text-brand-700' : 'text-ink')}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
