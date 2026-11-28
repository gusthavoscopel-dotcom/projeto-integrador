import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Coffee, Inbox, UserCheck } from 'lucide-react';
import type { TicketView } from '@/types';
import { useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { ticketService } from '@/services/ticketService';
import { PRIORITY_ORDER } from '@/utils/meta';
import { formatDuration, formatPercent, formatRelative } from '@/utils/format';
import { avgResolutionHours, isActive, isDone, slaCompliance } from '@/utils/metrics';
import { SLA_TONE, slaInfo } from '@/utils/sla';
import { cn } from '@/utils/cn';
import { Avatar, Badge, Button, EmptyState, ErrorState, PageHeader, Skeleton, Tabs } from '@/components/ui';
import { CategoryLabel, PriorityBadge, StatusBadge } from '@/components/tickets/TicketBadges';

type Queue = 'disponiveis' | 'meus' | 'andamento' | 'resolvidos';

const byUrgency = (a: TicketView, b: TicketView) =>
  PRIORITY_ORDER.indexOf(b.priority) - PRIORITY_ORDER.indexOf(a.priority) || a.createdAt.localeCompare(b.createdAt);

export default function ServicePage() {
  usePageTitle('Atendimentos');
  const user = useUser();
  const toast = useToast();
  const navigate = useNavigate();
  const [queue, setQueue] = useState<Queue>('disponiveis');
  const [assuming, setAssuming] = useState<string | null>(null);
  const all = useAsync(() => ticketService.listAll(), [], { watch: ['tickets'] });

  const groups = useMemo(() => {
    const list = all.data ?? [];
    const thirtyDays = Date.now() - 30 * 86_400_000;
    return {
      disponiveis: list.filter((t) => t.status === 'aberto' && !t.technicianId).sort(byUrgency),
      meus: list.filter((t) => t.technicianId === user.employeeId && isActive(t.status)).sort(byUrgency),
      andamento: list.filter((t) => t.technicianId && (t.status === 'em_atendimento' || t.status === 'em_analise')).sort(byUrgency),
      resolvidos: list
        .filter((t) => t.technicianId === user.employeeId && isDone(t.status))
        .sort((a, b) => (b.resolvedAt ?? '').localeCompare(a.resolvedAt ?? '')),
      mine30: list.filter((t) => t.technicianId === user.employeeId && t.resolvedAt && new Date(t.resolvedAt).getTime() >= thirtyDays),
    };
  }, [all.data, user.employeeId]);

  async function assume(t: TicketView) {
    setAssuming(t.id);
    try {
      await ticketService.assume(t.id, user);
      toast.success(`Você assumiu ${t.number}`, 'O chamado foi para a sua fila.');
    } catch (err) {
      toast.error('Não foi possível assumir', (err as Error).message);
    } finally {
      setAssuming(null);
    }
  }

  const rows = queue === 'disponiveis' ? groups.disponiveis : queue === 'meus' ? groups.meus : queue === 'andamento' ? groups.andamento : groups.resolvidos;

  const EMPTY: Record<Queue, { icon: React.ReactNode; title: string; text: string }> = {
    disponiveis: { icon: <Coffee />, title: 'Nenhum chamado aguardando', text: 'Todos os chamados abertos já têm um técnico. Bom trabalho, equipe.' },
    meus: { icon: <Inbox />, title: 'Sua fila está vazia', text: 'Assuma um chamado na aba Disponíveis para começar.' },
    andamento: { icon: <Inbox />, title: 'Nada em andamento', text: 'Nenhum técnico está com chamados ativos no momento.' },
    resolvidos: { icon: <CheckCircle2 />, title: 'Nenhum chamado resolvido ainda', text: 'Os chamados que você resolver aparecem aqui.' },
  };

  return (
    <>
      <PageHeader title="Atendimento técnico" description="Sua fila de trabalho: assuma chamados disponíveis e acompanhe os que estão com você." />

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {[
          { label: 'Aguardando técnico', value: groups.disponiveis.length, accent: groups.disponiveis.some((t) => t.priority === 'urgente') ? 'urgentes na fila' : undefined },
          { label: 'Na minha fila', value: groups.meus.length },
          { label: 'Resolvidos por mim em 30 dias', value: groups.mine30.length },
          { label: 'Meu tempo médio de resolução', value: formatDuration(avgResolutionHours(groups.mine30)), sub: `${formatPercent(slaCompliance(groups.mine30))} no prazo` },
        ].map((s) => (
          <div key={s.label} className="bg-surface px-5 py-4">
            <p className="text-sm text-muted">{s.label}</p>
            {all.loading ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1.5 flex items-baseline gap-2">
                <span className="num text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink">{s.value}</span>
                {s.sub && <span className="num text-sm font-medium text-muted">{s.sub}</span>}
                {s.accent && <Badge tone="red">{s.accent}</Badge>}
              </p>
            )}
          </div>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <Tabs
          className="px-3 pt-1"
          value={queue}
          onChange={setQueue}
          items={[
            { value: 'disponiveis', label: 'Disponíveis', count: groups.disponiveis.length },
            { value: 'meus', label: 'Atribuídos a mim', count: groups.meus.length },
            { value: 'andamento', label: 'Em andamento na equipe', count: groups.andamento.length },
            { value: 'resolvidos', label: 'Resolvidos por mim', count: groups.resolvidos.length },
          ]}
        />

        {all.error ? (
          <ErrorState message={all.error.message} onRetry={all.reload} />
        ) : all.loading ? (
          <div className="space-y-3 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 rounded-md" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={EMPTY[queue].icon} title={EMPTY[queue].title} description={EMPTY[queue].text} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.slice(0, 40).map((t) => {
              const sla = slaInfo(t);
              return (
                <li key={t.id} className="group relative flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-subtle/50 sm:flex-row sm:items-center">
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-y-3 left-0 w-[3px] rounded-r-full',
                      t.priority === 'urgente' ? 'bg-red-500' : t.priority === 'alta' ? 'bg-orange-500' : 'bg-transparent',
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="num text-xs font-medium text-muted">{t.number}</span>
                      <PriorityBadge priority={t.priority} />
                      <CategoryLabel category={t.category} />
                    </div>
                    <Link to={`/chamados/${t.id}`} className="focus-ring mt-1 block rounded font-medium text-ink hover:text-brand-700">
                      {t.title}
                    </Link>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      {t.requester && (
                        <span className="inline-flex items-center gap-1.5">
                          <Avatar name={t.requester.name} size="xs" />
                          {t.requester.name}, {t.department?.name}
                        </span>
                      )}
                      <span>aberto {formatRelative(t.createdAt)}</span>
                      {queue === 'andamento' && t.technician && <span>com {t.technician.name}</span>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
                    {queue === 'resolvidos' ? <StatusBadge status={t.status} /> : <Badge tone={SLA_TONE[sla.state]}>{sla.label}</Badge>}
                    {queue === 'disponiveis' ? (
                      <Button size="sm" icon={<UserCheck className="h-3.5 w-3.5" />} loading={assuming === t.id} onClick={() => assume(t)}>
                        Assumir
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" iconRight={<ArrowRight className="h-3.5 w-3.5" />} onClick={() => navigate(`/chamados/${t.id}`)}>
                        {queue === 'meus' ? 'Continuar' : 'Abrir'}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
