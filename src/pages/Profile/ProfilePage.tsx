import { CalendarDays, ClipboardList, Mail, Monitor, Pencil, Phone } from 'lucide-react';
import { useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { employeeService } from '@/services/employeeService';
import { ticketService } from '@/services/ticketService';
import { equipmentService } from '@/services/equipmentService';
import { EQUIPMENT_CONDITION, ROLE_META } from '@/utils/meta';
import { formatDate } from '@/utils/format';
import { isActive, isDone } from '@/utils/metrics';
import { Avatar, Badge, ButtonLink, EmptyState, Panel, Skeleton } from '@/components/ui';
import { TicketTable } from '@/components/tickets/TicketTable';

export default function ProfilePage() {
  usePageTitle('Meu perfil');
  const user = useUser();
  const data = useAsync(
    async () => {
      const [me, requested, attended, equipment] = await Promise.all([
        employeeService.getById(user.employeeId),
        ticketService.listAll({ requesterId: user.employeeId }),
        ticketService.listAll({ technicianId: user.employeeId }),
        equipmentService.listAll(),
      ]);
      return { me, requested, attended, equipment: equipment.filter((e) => e.responsibleId === user.employeeId) };
    },
    [user.employeeId],
    { watch: ['tickets', 'employees'] },
  );
  const d = data.data;
  const staff = user.role !== 'funcionario';

  return (
    <div className="space-y-6">
      <section className="panel overflow-hidden">
        <div className="h-20 bg-[#0B1A36]" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end">
          <Avatar name={user.name} src={d?.me.avatarUrl} size="2xl" className="-mt-10 ring-4 ring-surface" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">{user.name}</h1>
            <p className="text-base text-muted">
              {user.title}
              {d && `, ${d.me.department?.name}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="blue">{ROLE_META[user.role].label}</Badge>
            <ButtonLink to="/configuracoes?aba=perfil" variant="secondary" size="sm" icon={<Pencil className="h-3.5 w-3.5" />}>
              Editar perfil
            </ButtonLink>
          </div>
        </div>
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-3">
          {[
            { icon: Mail, label: 'E-mail', value: user.email },
            { icon: Phone, label: 'Telefone', value: d?.me.phone },
            { icon: CalendarDays, label: 'Admissão', value: d && formatDate(d.me.admissionDate) },
          ].map((i) => (
            <div key={i.label} className="flex items-center gap-3 bg-surface px-6 py-3.5">
              <i.icon className="h-4 w-4 text-faint" />
              <div className="min-w-0">
                <p className="text-xs text-muted">{i.label}</p>
                <p className="num truncate text-sm text-ink">{i.value ?? '…'}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {[
          { label: 'Chamados que abri', value: d?.requested.length },
          { label: 'Meus chamados em aberto', value: d?.requested.filter((t) => isActive(t.status)).length },
          ...(staff
            ? [
                { label: 'Atendimentos assumidos', value: d?.attended.length },
                { label: 'Atendimentos resolvidos', value: d?.attended.filter((t) => isDone(t.status)).length },
              ]
            : [
                { label: 'Chamados concluídos', value: d?.requested.filter((t) => isDone(t.status)).length },
                { label: 'Equipamentos comigo', value: d?.equipment.length },
              ]),
        ].map((s) => (
          <div key={s.label} className="bg-surface px-5 py-4">
            <p className="text-sm text-muted">{s.label}</p>
            {s.value === undefined ? <Skeleton className="mt-2 h-7 w-10" /> : <p className="num mt-1.5 text-[26px] font-semibold leading-none text-ink">{s.value}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel flush className="lg:col-span-8" title="Histórico de solicitações" description="Chamados que você abriu">
          <div className="border-t border-line">
            <TicketTable
              rows={d?.requested.slice(0, 8)}
              loading={data.loading}
              hide={['number', 'requester', 'department', 'technician', 'category']}
              empty={<EmptyState compact icon={<ClipboardList />} title="Nenhum chamado aberto por você" />}
            />
          </div>
        </Panel>
        <Panel className="lg:col-span-4" title="Equipamentos sob minha responsabilidade">
          {!d ? (
            <Skeleton className="h-24" />
          ) : d.equipment.length === 0 ? (
            <EmptyState compact icon={<Monitor />} title="Nenhum equipamento vinculado" />
          ) : (
            <ul className="divide-y divide-line">
              {d.equipment.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{e.name}</p>
                    <p className="num text-xs text-muted">
                      {e.assetTag}, {e.brand} {e.model}
                    </p>
                  </div>
                  <Badge tone={EQUIPMENT_CONDITION[e.condition].tone}>{EQUIPMENT_CONDITION[e.condition].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
