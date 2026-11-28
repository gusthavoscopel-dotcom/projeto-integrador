import { useState } from 'react';
import { ChevronDown, Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { useToast } from '@/contexts/ToastContext';
import { useChartTheme } from '@/hooks/useChartTheme';
import { reportService } from '@/services/reportService';
import { departmentService } from '@/services/departmentService';
import { PERIODS, type PeriodKey } from '@/utils/metrics';
import { formatDate, formatDuration, formatPercent } from '@/utils/format';
import { downloadCsv } from '@/utils/csv';
import { cn } from '@/utils/cn';
import { Button, Dropdown, ErrorState, PageHeader, Panel, Segmented, Select, Skeleton } from '@/components/ui';
import { KpiBand, Delta } from '@/components/dashboard/KpiBand';
import { BarList, Legend, TicketsPeriodChart } from '@/components/dashboard/charts';
import { CategoryBarChart, PrioritySplit, ResolutionTimeChart, TechnicianTable } from '@/components/reports/ReportCharts';

export default function ReportsPage() {
  usePageTitle('Relatórios');
  const toast = useToast();
  const chart = useChartTheme();
  const [period, setPeriod] = useState<PeriodKey>('30d');
  const [departmentId, setDepartmentId] = useState('');
  const report = useAsync(() => reportService.reports(period, departmentId || undefined), [period, departmentId], { watch: ['tickets'] });
  const departments = useAsync(() => departmentService.list(), []);
  const d = report.data;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label ?? '';
  const compare = `vs. ${periodLabel} anteriores`;

  function exportPeriod() {
    if (!d) return;
    downloadCsv(
      `chamados-por-periodo-${period}.csv`,
      d.byPeriod.map((p) => ({ Período: p.label, Abertos: p.abertos, Resolvidos: p.resolvidos, 'Tempo médio (h)': p.tempoMedio })),
    );
    toast.success('Relatório exportado', 'Chamados por período (CSV).');
  }
  function exportTechs() {
    if (!d) return;
    downloadCsv(
      `desempenho-tecnicos-${period}.csv`,
      d.technicians.map((t) => ({
        Técnico: t.name,
        Atribuídos: t.assigned,
        'Em andamento': t.active,
        Resolvidos: t.resolved,
        'Primeira resposta (h)': t.avgFirstResponse.toFixed(1),
        'Tempo médio (h)': t.avgResolution.toFixed(1),
        'No prazo (%)': Math.round(t.sla * 100),
      })),
    );
    toast.success('Relatório exportado', 'Desempenho dos técnicos (CSV).');
  }

  const block = (h: string) => <Skeleton className={cn('w-full rounded-md', h)} />;

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Indicadores do suporte técnico para acompanhar volume, prazos e produtividade."
        actions={
          <Dropdown
            width="w-64"
            trigger={({ toggle, open }) => (
              <Button icon={<Download className="h-4 w-4" />} iconRight={<ChevronDown className="h-4 w-4" />} onClick={toggle} aria-expanded={open} data-print-hide>
                Exportar
              </Button>
            )}
            items={[
              { label: 'Chamados por período', hint: 'CSV', icon: <FileSpreadsheet className="h-4 w-4" />, onSelect: exportPeriod },
              { label: 'Desempenho dos técnicos', hint: 'CSV', icon: <FileSpreadsheet className="h-4 w-4" />, onSelect: exportTechs },
              'separator',
              { label: 'Imprimir ou salvar em PDF', icon: <Printer className="h-4 w-4" />, onSelect: () => window.print() },
            ]}
          />
        }
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center" data-print-hide>
        <Segmented ariaLabel="Período" value={period} onChange={setPeriod} items={PERIODS.map((p) => ({ value: p.value, label: p.label }))} />
        <Select
          aria-label="Departamento"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          placeholder="Todos os departamentos"
          options={(departments.data ?? []).map((x) => ({ value: x.id, label: x.name }))}
          className="sm:w-60"
        />
        {d && (
          <p className="num text-sm text-muted sm:ml-auto">
            {formatDate(d.range.start)} a {formatDate(d.range.end)}
          </p>
        )}
      </div>

      {report.error ? (
        <div className="panel">
          <ErrorState message={report.error.message} onRetry={report.reload} />
        </div>
      ) : (
        <div className={cn('space-y-6 transition-opacity', report.refreshing && 'opacity-60')}>
          <div className="[&>div]:xl:grid-cols-4">
            <KpiBand
              loading={report.loading}
              items={
                d
                  ? [
                      { label: 'Chamados no período', value: d.totals.tickets, context: <Delta value={d.totals.ticketsDelta} goodWhen="neutral" suffix={compare} /> },
                      { label: 'Resolvidos', value: d.totals.resolved, context: `${formatPercent(d.totals.resolved / Math.max(1, d.totals.tickets))} dos abertos no período` },
                      {
                        label: 'Tempo médio de atendimento (horas)',
                        value: Math.round(d.totals.avgResolution * 10) / 10,
                        context: (
                          <span>
                            {formatDuration(d.totals.avgResolution)},{' '}
                            <Delta
                              value={d.totals.avgResolutionPrev ? (d.totals.avgResolution - d.totals.avgResolutionPrev) / d.totals.avgResolutionPrev : null}
                              goodWhen="down"
                              suffix={compare}
                            />
                          </span>
                        ),
                      },
                      {
                        label: 'Resolvidos no prazo (%)',
                        value: Math.round(d.totals.sla * 100),
                        context: <Delta value={d.totals.slaPrev ? (d.totals.sla - d.totals.slaPrev) / d.totals.slaPrev : null} goodWhen="up" suffix={compare} />,
                      },
                    ]
                  : []
              }
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Panel
              className="lg:col-span-8"
              title="Chamados por período"
              description="Quantos chegaram e quantos foram resolvidos"
              actions={
                <Legend
                  items={[
                    { label: 'Abertos', color: chart.series[0] },
                    { label: 'Resolvidos', color: chart.series[1], kind: 'line' },
                  ]}
                />
              }
            >
              {d ? <TicketsPeriodChart data={d.byPeriod} height={280} /> : block('h-[280px]')}
            </Panel>
            <Panel className="lg:col-span-4" title="Chamados por prioridade" description="Do total aberto no período">
              {d ? <PrioritySplit data={d.byPriority} /> : block('h-40')}
            </Panel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Chamados por categoria">{d ? <CategoryBarChart data={d.byCategory} /> : block('h-64')}</Panel>
            <Panel title="Chamados por departamento" description={departmentId ? 'Filtrado por um departamento' : undefined}>
              {d ? <BarList items={d.byDepartment.map((x) => ({ key: x.key, label: x.label, value: x.value }))} /> : block('h-64')}
            </Panel>
          </div>

          <Panel title="Tempo médio de atendimento" description="Horas entre a abertura e a solução, pelos chamados resolvidos em cada intervalo">
            {d ? <ResolutionTimeChart data={d.byPeriod} /> : block('h-[220px]')}
          </Panel>

          <Panel flush title="Desempenho dos técnicos" description="Chamados abertos no período, por técnico responsável">
            {d ? <TechnicianTable data={d.technicians} /> : <div className="px-5 pb-5">{block('h-48')}</div>}
          </Panel>
        </div>
      )}
    </>
  );
}
