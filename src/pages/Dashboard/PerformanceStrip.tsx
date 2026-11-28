import { Gauge, Timer, TimerReset, Target } from 'lucide-react';
import type { DashboardData } from '@/services/reportService';
import { formatDuration, formatPercent } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Skeleton, Tooltip } from '@/components/ui';

interface Props {
  loading?: boolean;
  data?: DashboardData['performance'];
}

function Trend({ current, previous, lowerIsBetter }: { current: number; previous: number; lowerIsBetter?: boolean }) {
  if (!previous) return null;
  const diff = (current - previous) / previous;
  if (Math.abs(diff) < 0.01) return <span className="text-xs text-muted">estável</span>;
  const better = lowerIsBetter ? diff < 0 : diff > 0;
  return (
    <span className={cn('num text-xs font-semibold', better ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400')}>
      {diff > 0 ? '+' : '−'}
      {formatPercent(Math.abs(diff))}
    </span>
  );
}

/** Indicadores de desempenho do suporte (últimos 30 dias x 30 anteriores). */
export function PerformanceStrip({ loading, data }: Props) {
  const items = data
    ? [
        {
          icon: Timer,
          label: 'Primeira resposta',
          value: formatDuration(data.avgFirstResponse),
          hint: 'Tempo médio entre a abertura e um técnico assumir',
          trend: <Trend current={data.avgFirstResponse} previous={data.avgFirstResponsePrev} lowerIsBetter />,
        },
        {
          icon: TimerReset,
          label: 'Tempo médio de resolução',
          value: formatDuration(data.avgResolution),
          hint: 'Da abertura até a solução aplicada',
          trend: <Trend current={data.avgResolution} previous={data.avgResolutionPrev} lowerIsBetter />,
        },
        {
          icon: Target,
          label: 'Dentro do prazo',
          value: formatPercent(data.sla),
          meter: data.sla,
          hint: 'Prazos: urgente 4 h, alta 8 h, média 24 h, baixa 72 h',
          trend: <Trend current={data.sla} previous={data.slaPrev} />,
        },
        {
          icon: Gauge,
          label: 'Taxa de resolução',
          value: formatPercent(data.resolutionRate),
          meter: data.resolutionRate,
          hint: 'Chamados do mês que já foram resolvidos',
        },
      ]
    : [];

  return (
    <section className="panel" aria-labelledby="perf-title">
      <header className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
        <h2 id="perf-title" className="text-md font-semibold tracking-tight text-ink">
          Desempenho do suporte
        </h2>
        <p className="text-xs text-muted">Últimos 30 dias, comparado aos 30 dias anteriores</p>
      </header>
      <div className="grid gap-x-8 gap-y-5 px-5 pb-5 pt-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading || !data
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)
          : items.map((item) => (
              <div key={item.label} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <Tooltip content={item.hint}>
                    <p className="cursor-help text-sm text-muted underline decoration-line-strong decoration-dotted underline-offset-4">
                      {item.label}
                    </p>
                  </Tooltip>
                  <div className="mt-1 flex items-baseline gap-2">
                    <p className="num text-xl font-semibold tracking-[-0.02em] text-ink">{item.value}</p>
                    {item.trend}
                  </div>
                  {item.meter !== undefined && (
                    <div className="mt-2 h-1.5 rounded-full bg-brand-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.round(item.meter * 100)}%` }} />
                    </div>
                  )}
                </div>
              </div>
            ))}
      </div>
    </section>
  );
}
