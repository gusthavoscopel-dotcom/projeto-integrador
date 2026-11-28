import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/utils/cn';
import { formatNumber, formatPercent } from '@/utils/format';
import { Skeleton } from '@/components/ui';

export interface Kpi {
  label: string;
  value: number;
  context?: ReactNode;
  to?: string;
  icon?: ReactNode;
}

/**
 * Faixa única de indicadores separados por linhas finas — evita a grade de
 * "cartõezinhos" repetidos e deixa os números lado a lado para comparação.
 */
export function KpiBand({ items, loading }: { items: Kpi[]; loading?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3 xl:grid-cols-6">
      {(loading ? Array.from({ length: 6 }, () => null) : items).map((kpi, i) => {
        const cell = (
          <>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              {kpi?.icon}
              {kpi?.label ?? <Skeleton className="h-4 w-24" />}
            </p>
            {kpi ? (
              <p className="num mt-2 text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink">{formatNumber(kpi.value)}</p>
            ) : (
              <Skeleton className="mt-3 h-7 w-16" />
            )}
            <div className="mt-2 min-h-[16px] text-xs text-muted">{kpi?.context}</div>
          </>
        );
        return (
          <div
            key={kpi?.label ?? i}
            className="bg-surface"
          >
            {kpi?.to ? (
              <Link to={kpi.to} className="focus-ring block h-full px-5 py-4 transition-colors hover:bg-subtle/60">
                {cell}
              </Link>
            ) : (
              <div className="px-5 py-4">{cell}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Variação contra o período anterior. `goodWhen` define a cor da seta. */
export function Delta({ value, goodWhen = 'up', suffix = 'vs. 30 dias anteriores' }: { value: number | null; goodWhen?: 'up' | 'down' | 'neutral'; suffix?: string }) {
  if (value === null || !Number.isFinite(value)) return <span>sem base de comparação</span>;
  const up = value >= 0;
  const good = goodWhen === 'neutral' ? null : (goodWhen === 'up') === up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={cn(
          'num inline-flex items-center font-semibold',
          good === null ? 'text-ink-2' : good ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        {formatPercent(Math.abs(value))}
      </span>
      {suffix}
    </span>
  );
}
