import { Link } from 'react-router-dom';
import { ClipboardList, Megaphone, Monitor, Plus } from 'lucide-react';
import { useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { ticketService } from '@/services/ticketService';
import { equipmentService } from '@/services/equipmentService';
import { notificationService } from '@/services/notificationService';
import { EQUIPMENT_CATEGORY, EQUIPMENT_CONDITION } from '@/utils/meta';
import { useCategories } from '@/contexts/CategoriesContext';
import { firstName, formatRelative } from '@/utils/format';
import { isActive } from '@/utils/metrics';
import { Badge, ButtonLink, EmptyState, Panel, Skeleton } from '@/components/ui';
import { TicketTable } from '@/components/tickets/TicketTable';
import { useCategoryIcon } from '@/components/tickets/TicketBadges';


/** Página inicial do perfil Funcionário: foco em pedir ajuda e acompanhar. */
export function EmployeeHome() {
  usePageTitle('Início');
  const user = useUser();
  const categories = useCategories();
  const iconFor = useCategoryIcon();
  const tickets = useAsync(() => ticketService.listAll({ requesterId: user.employeeId }), [user.employeeId], { watch: ['tickets'] });
  const equipment = useAsync(() => equipmentService.listAll(), [], { watch: ['equipment'] });
  const notices = useAsync(() => notificationService.list(user), [user.id], { watch: ['notifications'] });

  const mine = tickets.data ?? [];
  const myEquipment = (equipment.data ?? []).filter((e) => e.responsibleId === user.employeeId);
  const counts = {
    waiting: mine.filter((t) => t.status === 'aberto').length,
    progress: mine.filter((t) => t.status === 'em_atendimento' || t.status === 'em_analise').length,
    done: mine.filter((t) => !isActive(t.status)).length,
  };

  return (
    <div className="space-y-6">
      <section className="panel overflow-hidden">
        <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-7">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Olá, {firstName(user.name)}. Em que podemos ajudar?</h1>
            <p className="mt-1.5 max-w-xl text-base text-muted">
              Abra um chamado para a equipe de TI e acompanhe cada etapa por aqui. Escolha o tipo de problema para começar mais rápido.
            </p>
          </div>
          <ButtonLink to="/chamados/novo" size="lg" icon={<Plus className="h-4 w-4" />}>
            Abrir chamado
          </ButtonLink>
        </div>
        <div className="flex gap-2 overflow-x-auto border-t border-line bg-subtle/50 px-6 py-3 md:px-7">
          {categories.active.filter((c) => c.id !== 'outros').map(({ id: c, name }) => {
            const Icon = iconFor(c);
            return (
              <Link
                key={c}
                to={`/chamados/novo?categoria=${c}`}
                className="focus-ring inline-flex shrink-0 items-center gap-2 rounded-md border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-2 transition hover:border-brand-500/50 hover:text-brand-700"
              >
                <Icon className="h-4 w-4 text-faint" />
                {name}
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-line bg-line">
            {[
              { label: 'Aguardando técnico', value: counts.waiting, to: '/chamados?status=aberto' },
              { label: 'Em andamento', value: counts.progress, to: '/chamados?status=em_atendimento' },
              { label: 'Concluídos', value: counts.done, to: '/chamados?status=resolvido' },
            ].map((c) => (
              <Link key={c.label} to={c.to} className="focus-ring bg-surface px-4 py-4 transition hover:bg-subtle/60 sm:px-5">
                <p className="text-sm text-muted">{c.label}</p>
                {tickets.loading ? (
                  <Skeleton className="mt-2 h-7 w-10" />
                ) : (
                  <p className="num mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink">{c.value}</p>
                )}
              </Link>
            ))}
          </div>

          <Panel
            flush
            title="Minhas solicitações"
            description="Chamados que você abriu, do mais recente para o mais antigo"
            actions={
              <ButtonLink to="/chamados" variant="ghost" size="sm" icon={<ClipboardList className="h-4 w-4" />}>
                Histórico completo
              </ButtonLink>
            }
          >
            <div className="border-t border-line">
              <TicketTable
                rows={mine.slice(0, 6)}
                loading={tickets.loading}
                hide={['number', 'requester', 'department', 'technician']}
                empty={
                  <EmptyState
                    icon={<ClipboardList />}
                    title="Você ainda não abriu chamados"
                    description="Quando algo não funcionar, registre aqui e a equipe de TI será avisada."
                    action={<ButtonLink to="/chamados/novo">Abrir meu primeiro chamado</ButtonLink>}
                  />
                }
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Panel title="Meus equipamentos" description="Itens de patrimônio sob sua responsabilidade">
            {equipment.loading ? (
              <Skeleton className="h-24" />
            ) : myEquipment.length === 0 ? (
              <EmptyState compact icon={<Monitor />} title="Nenhum equipamento vinculado" />
            ) : (
              <ul className="divide-y divide-line">
                {myEquipment.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-md bg-subtle text-muted">
                      <Monitor className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{e.name}</p>
                      <p className="num truncate text-xs text-muted">
                        {e.assetTag}, {EQUIPMENT_CATEGORY[e.category].label}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge tone={EQUIPMENT_CONDITION[e.condition].tone}>{EQUIPMENT_CONDITION[e.condition].label}</Badge>
                      <Link
                        to={`/chamados/novo?equipamento=${e.id}`}
                        className="focus-ring rounded text-xs font-medium text-brand-600 hover:underline"
                      >
                        Relatar problema
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Avisos da TI">
            {notices.loading ? (
              <Skeleton className="h-20" />
            ) : (
              <ul className="space-y-4">
                {(notices.data ?? []).slice(0, 4).map((n) => (
                  <li key={n.id} className="flex gap-3">
                    <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink">{n.title}</p>
                      <p className="text-sm text-muted">{n.description}</p>
                      <p className="mt-0.5 text-xs text-faint">{formatRelative(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
