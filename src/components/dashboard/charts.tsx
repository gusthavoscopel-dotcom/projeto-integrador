import type { ReactNode } from 'react';
import { Area, AreaChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PeriodPoint } from '@/utils/metrics';
import { useChartTheme } from '@/hooks/useChartTheme';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

interface TooltipRow {
  label: string;
  value: ReactNode;
  color: string;
}

/** Caixa de tooltip comum a todos os gráficos. */
export function ChartTooltipBox({ title, rows }: { title: ReactNode; rows: TooltipRow[] }) {
  return (
    <div className="min-w-[160px] rounded-md border border-line bg-surface px-3 py-2 shadow-pop">
      <p className="mb-1.5 text-xs font-medium text-muted">{title}</p>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 py-0.5 text-sm">
          <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
          <span className="flex-1 text-ink-2">{r.label}</span>
          <span className="num font-semibold text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; kind?: 'line' | 'dot' }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5 text-xs text-muted">
          {i.kind === 'line' ? (
            <span className="h-0.5 w-3 rounded-full" style={{ background: i.color }} />
          ) : (
            <span className="h-2 w-2 rounded-full" style={{ background: i.color }} />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Chamados abertos (área) x resolvidos (linha) ao longo do período. */
export function TicketsPeriodChart({ data, height = 260 }: { data: PeriodPoint[]; height?: number }) {
  const c = useChartTheme();
  const interval = data.length > 16 ? Math.ceil(data.length / 8) - 1 : 0;
  return (
    <div style={{ height }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="fillOpen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.series[0]} stopOpacity={0.16} />
              <stop offset="100%" stopColor={c.series[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={c.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: c.axis }}
            tick={{ fill: c.text, fontSize: 11 }}
            interval={interval}
            tickMargin={8}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.text, fontSize: 11 }} width={32} />
          <Tooltip
            cursor={{ stroke: c.axis, strokeWidth: 1 }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  title={label}
                  rows={[
                    { label: 'Abertos', value: payload.find((p) => p.dataKey === 'abertos')?.value as number, color: c.series[0] },
                    { label: 'Resolvidos', value: payload.find((p) => p.dataKey === 'resolvidos')?.value as number, color: c.series[1] },
                  ]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="abertos"
            stroke={c.series[0]}
            strokeWidth={2}
            fill="url(#fillOpen)"
            animationDuration={700}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: c.surface }}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="resolvidos"
            stroke={c.series[1]}
            strokeWidth={2}
            dot={false}
            animationDuration={700}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: c.surface }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface BarListProps {
  items: { key: string; label: string; value: number; hint?: string }[];
  format?: (v: number) => string;
  onSelect?: (key: string) => void;
  color?: string;
}

/** Barras horizontais em HTML: rótulo à esquerda, valor na ponta. Acessível e responsivo. */
export function BarList({ items, format = formatNumber, onSelect, color }: BarListProps) {
  const c = useChartTheme();
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const Tag = onSelect ? 'button' : 'div';
        return (
          <li key={item.key}>
            <Tag
              {...(onSelect ? { onClick: () => onSelect(item.key), type: 'button' as const } : {})}
              className={cn('group block w-full text-left', onSelect && 'focus-ring rounded')}
              title={`${item.label}: ${format(item.value)}`}
            >
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-ink-2 group-hover:text-ink">{item.label}</span>
                <span className="num shrink-0 font-semibold text-ink">{format(item.value)}</span>
              </div>
              <div className="h-2 rounded-full bg-subtle">
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${Math.max(item.value ? 2 : 0, (item.value / max) * 100)}%`, background: color ?? c.series[0] }}
                />
              </div>
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}
