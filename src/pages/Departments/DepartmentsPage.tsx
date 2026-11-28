import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, MapPin, MoreHorizontal, Pencil, Plus, Trash2, Users } from 'lucide-react';
import type { DepartmentWithStats } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { useToast } from '@/contexts/ToastContext';
import { useChartTheme } from '@/hooks/useChartTheme';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { formatPercent, normalize } from '@/utils/format';
import {
  Avatar,
  Badge,
  Button,
  ButtonLink,
  ConfirmDialog,
  Drawer,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  PersonCell,
  SearchInput,
  Skeleton,
} from '@/components/ui';
import { DepartmentIcon } from '@/components/departments/DepartmentIcon';
import { DepartmentFormModal } from '@/components/departments/DepartmentFormModal';

export default function DepartmentsPage() {
  usePageTitle('Departamentos');
  const toast = useToast();
  const chart = useChartTheme();
  const [params, setParams] = useSearchParams();
  const list = useAsync(() => departmentService.list(), [], { watch: ['departments', 'employees', 'tickets'] });
  const employees = useAsync(() => employeeService.listAll(), [], { watch: ['employees'] });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentWithStats | null>(null);
  const [viewing, setViewing] = useState<DepartmentWithStats | null>(null);
  const [deleting, setDeleting] = useState<DepartmentWithStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  const verId = params.get('ver');
  useEffect(() => {
    if (!verId || !list.data) return;
    setViewing(list.data.find((d) => d.id === verId) ?? null);
    params.delete('ver');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verId, list.data]);

  const members = useAsync(() => departmentService.members(viewing!.id), [viewing?.id], { enabled: !!viewing, watch: ['employees'] });
  const filteredMembers = useMemo(
    () => (members.data ?? []).filter((m) => normalize(`${m.name} ${m.role}`).includes(normalize(memberSearch))),
    [members.data, memberSearch],
  );

  const managerOf = (d: DepartmentWithStats) => employees.data?.find((e) => e.id === d.managerId);
  const totalEmployees = list.data?.reduce((a, d) => a + d.employeeCount, 0) ?? 0;

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await departmentService.remove(deleting.id);
      toast.success('Departamento excluído', deleting.name);
    } catch (err) {
      toast.error('Não foi possível excluir', (err as Error).message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Departamentos"
        description="Setores da empresa, seus responsáveis e quem trabalha em cada um."
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Novo departamento
          </Button>
        }
      />

      {list.error ? (
        <div className="panel">
          <ErrorState message={list.error.message} onRetry={list.reload} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Distribuição do quadro: uma barra única dividida por setor */}
          <section className="panel p-5" aria-labelledby="dist-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="dist-title" className="text-md font-semibold tracking-tight text-ink">
                Distribuição do quadro
              </h2>
              <p className="num text-sm text-muted">
                {totalEmployees} funcionários em {list.data?.length ?? 0} departamentos
              </p>
            </div>
            {list.loading || !list.data ? (
              <Skeleton className="mt-4 h-3" />
            ) : (
              <>
                <div className="mt-4 flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Funcionários por departamento">
                  {list.data.map((d, i) => (
                    <div
                      key={d.id}
                      title={`${d.name}: ${d.employeeCount}`}
                      style={{ flexGrow: d.employeeCount, background: chart.categorical[i % 8] }}
                      className="min-w-[2px]"
                    />
                  ))}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                  {list.data.map((d, i) => (
                    <li key={d.id} className="flex items-center gap-1.5 text-sm text-ink-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: chart.categorical[i % 8] }} />
                      {d.name}
                      <span className="num text-muted">{formatPercent(d.employeeCount / Math.max(1, totalEmployees))}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.loading
              ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[228px] rounded-lg" />)
              : list.data?.map((d) => {
                  const manager = managerOf(d);
                  return (
                    <article key={d.id} className="panel flex flex-col transition-colors hover:border-line-strong">
                      <div className="flex items-start gap-3 p-5 pb-4">
                        <DepartmentIcon icon={d.icon} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-md font-semibold tracking-tight text-ink">{d.name}</h3>
                            <Badge className="num">{d.code}</Badge>
                          </div>
                          <p className="mt-1 line-clamp-2 text-sm text-muted">{d.description || 'Sem descrição.'}</p>
                        </div>
                        <Dropdown
                          trigger={({ toggle, open }) => (
                            <IconButton label={`Ações para ${d.name}`} size="sm" onClick={toggle} aria-expanded={open}>
                              <MoreHorizontal className="h-4 w-4" />
                            </IconButton>
                          )}
                          items={[
                            { label: 'Ver integrantes', icon: <Users className="h-4 w-4" />, onSelect: () => setViewing(d) },
                            {
                              label: 'Editar',
                              icon: <Pencil className="h-4 w-4" />,
                              onSelect: () => {
                                setEditing(d);
                                setFormOpen(true);
                              },
                            },
                            'separator',
                            { label: 'Excluir', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(d) },
                          ]}
                        />
                      </div>

                      <dl className="mx-5 grid grid-cols-3 divide-x divide-line rounded-md border border-line">
                        {[
                          { label: 'Pessoas', value: d.employeeCount },
                          { label: 'Ativas', value: d.activeCount },
                          { label: 'Chamados ativos', value: d.openTickets },
                        ].map((s) => (
                          <div key={s.label} className="px-3 py-2.5">
                            <dt className="truncate text-xs text-muted">{s.label}</dt>
                            <dd className="num mt-0.5 text-lg font-semibold text-ink">{s.value}</dd>
                          </div>
                        ))}
                      </dl>

                      <div className="mt-auto flex items-center justify-between gap-3 px-5 py-4">
                        {manager ? (
                          <div className="flex min-w-0 items-center gap-2">
                            <Avatar name={manager.name} src={manager.avatarUrl} size="sm" />
                            <div className="min-w-0 leading-tight">
                              <p className="truncate text-sm font-medium text-ink">{manager.name}</p>
                              <p className="text-xs text-muted">Responsável</p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-faint">Sem responsável</p>
                        )}
                        <Button variant="secondary" size="sm" onClick={() => setViewing(d)}>
                          Ver integrantes
                        </Button>
                      </div>
                      <p className="flex items-center gap-1.5 border-t border-line px-5 py-2.5 text-xs text-muted">
                        <MapPin className="h-3.5 w-3.5" />
                        {d.location}
                      </p>
                    </article>
                  );
                })}
          </div>
          {list.data?.length === 0 && (
            <div className="panel">
              <EmptyState icon={<Building2 />} title="Nenhum departamento cadastrado" description="Crie o primeiro setor para organizar os funcionários." />
            </div>
          )}
        </div>
      )}

      <Drawer
        open={!!viewing}
        onClose={() => {
          setViewing(null);
          setMemberSearch('');
        }}
        title={viewing?.name ?? ''}
        description={viewing ? `${viewing.employeeCount} integrantes, ${viewing.location}` : undefined}
        footer={
          viewing && (
            <ButtonLink to={`/funcionarios?departamento=${viewing.id}`} variant="secondary">
              Abrir na lista de funcionários
            </ButtonLink>
          )
        }
      >
        <div className="border-b border-line p-4">
          <SearchInput value={memberSearch} onChange={setMemberSearch} placeholder="Pesquisar integrante" />
        </div>
        {members.loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <EmptyState compact icon={<Users />} title={memberSearch ? 'Ninguém encontrado' : 'Departamento sem integrantes'} />
        ) : (
          <ul className="divide-y divide-line">
            {filteredMembers.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <PersonCell name={m.name} detail={m.role} src={m.avatarUrl} />
                </div>
                {m.id === viewing?.managerId && <Badge tone="blue">Responsável</Badge>}
                {m.status === 'inativo' && <Badge tone="slate">Inativo</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Drawer>

      <DepartmentFormModal open={formOpen} onClose={() => setFormOpen(false)} department={editing} employees={employees.data ?? []} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={busy}
        title="Excluir departamento?"
        description={
          deleting && deleting.employeeCount > 0 ? (
            <>
              <strong className="font-semibold text-ink">{deleting.name}</strong> tem {deleting.employeeCount} funcionários. A exclusão será
              recusada até que todos sejam transferidos.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{deleting?.name}</strong> será removido permanentemente.
            </>
          )
        }
        confirmLabel="Excluir departamento"
      />
    </>
  );
}
