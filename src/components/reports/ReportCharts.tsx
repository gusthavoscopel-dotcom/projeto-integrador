import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PeriodPoint, Slice, TechnicianStats } from '@/utils/metrics';
import type { TicketPriority } from '@/types';
import { useChartTheme } from '@/hooks/useChartTheme';
import { formatDuration, formatPercent } from '@/utils/format';
import { Avatar } from '@/components/ui';
import { ChartTooltipBox } from '@/components/dashboard/charts';

/** Barras horizontais (Recharts) para categorias — uma série, uma cor. */
export function CategoryBarChart({ data }: { data: Slice[] }) {
  const c = useChartTheme();
  return (
    <div style={{ height: Math.max(220, data.length * 38) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 36, bottom: 0, left: 0 }} barCategoryGap={10}>
          <CartesianGrid horizontal={false} stroke={c.grid} />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.text, fontSize: 11 }} />
          <YAxis
            type="category"
            dataKey="label"
            width={138}
            tickLine={false}
            axisLine={{ stroke: c.axis }}
            tick={{ fill: c.text, fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: c.grid, opacity: 0.6 }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <ChartTooltipBox title={payload[0].payload.label} rows={[{ label: 'Chamados', value: payload[0].value as number, color: c.series[0] }]} />
              ) : null
            }
          />
          <Bar dataKey="value" fill={c.series[0]} radius={[0, 4, 4, 0]} maxBarSize={18} animationDuration={600}>
            <LabelList dataKey="value" position="right" offset={8} style={{ fill: c.text, fontSize: 12, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Tempo médio de resolução por intervalo — série única, sem legenda. */
export function ResolutionTimeChart({ data }: { data: PeriodPoint[] }) {
  const c = useChartTheme();
  const interval = data.length > 16 ? Math.ceil(data.length / 8) - 1 : 0;
  return (
    <div style={{ height: 220 }} className="-ml-2">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={c.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: c.axis }} tick={{ fill: c.text, fontSize: 11 }} interval={interval} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} tick={{ fill: c.text, fontSize: 11 }} width={40} unit=" h" />
          <Tooltip
            cursor={{ stroke: c.axis }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltipBox
                  title={label}
                  rows={[
                    { label: 'Tempo médio', value: formatDuration(payload[0].value as number), color: c.series[0] },
                    { label: 'Resolvidos', value: (payload[0].payload as PeriodPoint).resolvidos, color: 'transparent' },
                  ]}
                />
              ) : null
            }
          />
          <Line
            type="monotone"
            dataKey="tempoMedio"
            stroke={c.series[0]}
            strokeWidth={2}
            connectNulls
            dot={{ r: 3, fill: c.series[0], stroke: c.surface, strokeWidth: 2 }}
            activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }}
            animationDuration={600}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Prioridades como uma barra única dividida (parte de um todo), em rampa ordinal. */
export function PrioritySplit({ data }: { data: Slice<TicketPriority>[] }) {
  const c = useChartTheme();
  const total = data.reduce((a, s) => a + s.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 gap-[2px] overflow-hidden rounded" role="img" aria-label="Distribuição por prioridade">
        {data.map((s, i) =>
          s.value ? <div key={s.key} title={`${s.label}: ${s.value}`} style={{ flexGrow: s.value, background: c.ordinal[i] }} /> : null,
        )}
      </div>
      <ul className="mt-5 space-y-3">
        {data.map((s, i) => (
          <li key={s.key} className="flex items-center gap-3 text-sm">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c.ordinal[i] }} />
            <span className="flex-1 text-ink-2">{s.label}</span>
            <span className="num w-10 text-right font-semibold text-ink">{s.value}</span>
            <span className="num w-12 text-right text-muted">{formatPercent(s.value / total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tabela de desempenho por técnico, com barras proporcionais embutidas. */
export function TechnicianTable({ data }: { data: TechnicianStats[] }) {
  const maxResolved = Math.max(...data.map((t) => t.resolved), 1);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="border-y border-line bg-subtle/60 text-xs text-muted">
            <th className="px-5 py-2.5 font-medium">Técnico</th>
            <th className="px-4 py-2.5 text-right font-medium">Atribuídos</th>
            <th className="px-4 py-2.5 text-right font-medium">Em andamento</th>
            <th className="w-[22%] px-4 py-2.5 font-medium">Resolvidos</th>
            <th className="px-4 py-2.5 text-right font-medium">1ª resposta</th>
            <th className="px-4 py-2.5 text-right font-medium">Tempo médio</th>
            <th className="w-[16%] px-5 py-2.5 font-medium">No prazo</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {data.map((t) => (
            <tr key={t.id}>
              <td className="px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <Avatar name={t.name} size="sm" />
                  <div className="leading-tight">
                    <p className="text-sm font-medium text-ink">{t.name}</p>
                    <p className="text-xs text-muted">{t.role}</p>
                  </div>
                </div>
              </td>
              <td className="num px-4 py-3 text-right text-sm text-ink-2">{t.assigned}</td>
              <td className="num px-4 py-3 text-right text-sm text-ink-2">{t.active}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-subtle">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${(t.resolved / maxResolved) * 100}%` }} />
                  </div>
                  <span className="num w-7 text-right text-sm font-semibold text-ink">{t.resolved}</span>
                </div>
              </td>
              <td className="num px-4 py-3 text-right text-sm text-ink-2">{formatDuration(t.avgFirstResponse)}</td>
              <td className="num px-4 py-3 text-right text-sm text-ink-2">{formatDuration(t.avgResolution)}</td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${t.sla * 100}%` }} />
                  </div>
                  <span className="num w-10 text-right text-sm font-semibold text-ink">{t.resolved ? formatPercent(t.sla) : '—'}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
