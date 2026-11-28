import { useNavigate } from 'react-router-dom';
import { BarChart3, ClipboardList, Headset, Plus } from 'lucide-react';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { reportService } from '@/services/reportService';
import { firstName, formatPercent } from '@/utils/format';
import { ButtonLink, ErrorState, Panel, Skeleton } from '@/components/ui';
import { KpiBand, Delta } from '@/components/dashboard/KpiBand';
import { BarList, Legend, TicketsPeriodChart } from '@/components/dashboard/charts';
import { RecentActivity } from '@/components/dashboard/RecentActivity';
import { TicketTable } from '@/components/tickets/TicketTable';
import { useChartTheme } from '@/hooks/useChartTheme';
import { EmployeeHome } from './EmployeeHome';
import { PerformanceStrip } from './PerformanceStrip';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function DashboardPage() {
  const user = useUser();
  if (user.role === 'funcionario') return <EmployeeHome />;
  return <StaffDashboard />;
}

function StaffDashboard() {
  usePageTitle('Visão geral');
  const user = useUser();
  const { can } = useAuth();
  const navigate = useNavigate();
  const chart = useChartTheme();
  const { data, loading, error, reload } = useAsync(() => reportService.dashboard(), [], { watch: ['tickets', 'employees'] });

  const summary = data
    ? data.tickets.open === 0
      ? 'Nenhum chamado aguardando técnico. A fila está em dia.'
      : `${data.tickets.open} ${data.tickets.open === 1 ? 'chamado aguarda' : 'chamados aguardam'} técnico.${
          data.tickets.urgentOpen ? ` ${data.tickets.urgentOpen} ${data.tickets.urgentOpen === 1 ? 'urgente segue' : 'urgentes seguem'} em andamento.` : ''
        }`
    : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{longDate.format(new Date())}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {greeting()}, {firstName(user.name)}
          </h1>
          <div className="mt-1 text-base text-muted">{loading ? <Skeleton className="h-4 w-72" /> : summary}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can('reports.view') && (
            <ButtonLink to="/relatorios" variant="secondary" icon={<BarChart3 className="h-4 w-4" />}>
              Relatórios
            </ButtonLink>
          )}
          {user.role === 'tecnico' && (
            <ButtonLink to="/atendimentos" variant="secondary" icon={<Headset className="h-4 w-4" />}>
              Minha fila
            </ButtonLink>
          )}
          <ButtonLink to="/chamados/novo" icon={<Plus className="h-4 w-4" />}>
            Abrir chamado
          </ButtonLink>
        </div>
      </div>

      {error ? (
        <div className="panel">
          <ErrorState message={error.message} onRetry={reload} />
        </div>
      ) : (
        <>
          <KpiBand
            loading={loading}
            items={
              data
                ? [
                    {
                      label: 'Total de funcionários',
                      value: data.employees.total,
                      context: `${data.employees.admittedLast90} admitidos nos últimos 90 dias`,
                      to: can('employees.manage') ? '/funcionarios' : undefined,
                    },
                    {
                      label: 'Funcionários ativos',
                      value: data.employees.active,
                      context: `${formatPercent(data.employees.active / data.employees.total)} do quadro`,
                      to: can('employees.manage') ? '/funcionarios?situacao=ativo' : undefined,
                    },
                    {
                      label: 'Total de chamados',
                      value: data.tickets.total,
                      context: <Delta value={data.tickets.deltaLast30} goodWhen="neutral" suffix="no último mês" />,
                      to: '/chamados',
                    },
                    {
                      label: 'Chamados abertos',
                      value: data.tickets.open,
                      context: data.tickets.open ? 'aguardando um técnico' : 'fila vazia',
                      to: '/chamados?status=aberto',
                    },
                    {
                      label: 'Em atendimento',
                      value: data.tickets.inService,
                      context: `inclui ${data.tickets.inAnalysis} analisando`,
                      to: '/chamados?status=em_atendimento',
                    },
                    {
                      label: 'Chamados resolvidos',
                      value: data.tickets.resolved,
                      context: `${formatPercent(data.tickets.resolved / Math.max(1, data.tickets.total))} do total`,
                      to: '/chamados?status=resolvido',
                    },
                  ]
                : []
            }
          />

          <div className="grid gap-6 lg:grid-cols-12">
            <Panel
              className="lg:col-span-8"
              title="Chamados por período"
              description="Abertos e resolvidos por dia, últimos 30 dias"
              actions={
                <Legend
                  items={[
                    { label: 'Abertos', color: chart.series[0] },
                    { label: 'Resolvidos', color: chart.series[1], kind: 'line' },
                  ]}
                />
              }
            >
              {loading || !data ? <Skeleton className="h-[260px]" /> : <TicketsPeriodChart data={data.byPeriod} />}
            </Panel>
            <Panel className="lg:col-span-4" title="Chamados por departamento" description="Abertos nos últimos 30 dias">
              {loading || !data ? (
                <div className="space-y-4">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-7" />
                  ))}
                </div>
              ) : (
                <BarList
                  items={data.byDepartment.map((d) => ({ key: d.key, label: d.label, value: d.value }))}
                  onSelect={(id) => navigate(`/chamados?departamento=${id}`)}
                />
              )}
            </Panel>
          </div>

          <PerformanceStrip loading={loading} data={data?.performance} />

          <div className="grid gap-6 lg:grid-cols-12">
            <Panel
              className="lg:col-span-8"
              flush
              title="Últimos chamados registrados"
              actions={
                <ButtonLink to="/chamados" variant="ghost" size="sm" icon={<ClipboardList className="h-4 w-4" />}>
                  Ver todos
                </ButtonLink>
              }
            >
              <div className="border-t border-line">
                <TicketTable rows={data?.latest} loading={loading} hide={['number', 'department', 'category', 'technician', 'createdAt']} skeletonRows={6} />
              </div>
            </Panel>
            <Panel className="lg:col-span-4" title="Atividades recentes" description="Últimas ações da equipe de suporte">
              {loading || !data ? (
                <div className="space-y-4">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-9" />
                  ))}
                </div>
              ) : (
                <RecentActivity items={data.activity.slice(0, 7)} />
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

