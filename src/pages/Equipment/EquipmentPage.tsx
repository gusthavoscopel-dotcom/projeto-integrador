import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, FilterX, Laptop, MonitorSmartphone, MoreHorizontal, Pencil, Plus, Printer, Router, Smartphone, Trash2, Wrench, Mouse, Monitor, type LucideIcon } from 'lucide-react';
import type { EquipmentCategory, EquipmentCondition, EquipmentView } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce, usePageTitle } from '@/hooks/useUtils';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { equipmentService } from '@/services/equipmentService';
import { departmentService } from '@/services/departmentService';
import { employeeService } from '@/services/employeeService';
import { EQUIPMENT_CATEGORY, EQUIPMENT_CONDITION, options } from '@/utils/meta';
import { formatDate } from '@/utils/format';
import { downloadCsv } from '@/utils/csv';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  Toolbar,
  Tooltip,
  type Column,
} from '@/components/ui';
import { EquipmentFormModal } from '@/components/equipment/EquipmentFormModal';

const EQUIPMENT_ICON: Record<EquipmentCategory, LucideIcon> = {
  computador: MonitorSmartphone,
  notebook: Laptop,
  impressora: Printer,
  monitor: Monitor,
  roteador: Router,
  periferico: Mouse,
  telefone: Smartphone,
};

export default function EquipmentPage() {
  usePageTitle('Equipamentos');
  const { can } = useAuth();
  const toast = useToast();
  const { prefs } = usePreferences();
  const [params] = useSearchParams();
  const canManage = can('equipment.manage');

  const [search, setSearch] = useState(params.get('busca') ?? '');
  const [category, setCategory] = useState<EquipmentCategory | ''>('');
  const [condition, setCondition] = useState<EquipmentCondition | ''>('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 250);
  useEffect(() => setPage(1), [debounced, category, condition]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EquipmentView | null>(null);
  const [deleting, setDeleting] = useState<EquipmentView | null>(null);
  const [busy, setBusy] = useState(false);

  const filters = { search: debounced, category: category || undefined, condition: condition || undefined };
  const list = useAsync(() => equipmentService.list(filters, page, prefs.pageSize), [debounced, category, condition, page, prefs.pageSize], {
    watch: ['equipment', 'employees'],
  });
  const summary = useAsync(() => equipmentService.summary(), [], { watch: ['equipment'] });
  const departments = useAsync(() => departmentService.list(), []);
  const employees = useAsync(() => employeeService.listAll(), []);

  const hasFilters = !!(search || category || condition);
  const clear = () => {
    setSearch('');
    setCategory('');
    setCondition('');
  };

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await equipmentService.remove(deleting.id);
      toast.success('Equipamento excluído', `${deleting.name}, ${deleting.assetTag}`);
    } catch (err) {
      toast.error('Não foi possível excluir', (err as Error).message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  async function exportCsv() {
    const rows = await equipmentService.listAll(filters);
    downloadCsv(
      'equipamentos.csv',
      rows.map((e) => ({
        Patrimônio: e.assetTag,
        Equipamento: e.name,
        Categoria: EQUIPMENT_CATEGORY[e.category].label,
        Marca: e.brand,
        Modelo: e.model,
        Responsável: e.responsible?.name ?? 'Uso compartilhado',
        Departamento: e.department?.name ?? '',
        Estado: EQUIPMENT_CONDITION[e.condition].label,
        Aquisição: formatDate(e.acquiredAt),
      })),
    );
    toast.success('Planilha gerada', `${rows.length} equipamentos exportados.`);
  }

  const columns: Column<EquipmentView>[] = [
    {
      key: 'name',
      header: 'Equipamento',
      cell: (e) => {
        const Icon = EQUIPMENT_ICON[e.category];
        return (
          <div className="flex min-w-[220px] items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-muted">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{e.name}</p>
              <p className="truncate text-xs text-muted">
                {e.brand} {e.model}
              </p>
            </div>
          </div>
        );
      },
    },
    { key: 'tag', header: 'Patrimônio', cell: (e) => <span className="num whitespace-nowrap text-sm font-medium text-ink-2">{e.assetTag}</span> },
    { key: 'category', header: 'Categoria', hideBelow: 'xl', cell: (e) => <span className="text-sm text-ink-2">{EQUIPMENT_CATEGORY[e.category].label}</span> },
    {
      key: 'responsible',
      header: 'Responsável',
      hideBelow: 'lg',
      cell: (e) =>
        e.responsible ? (
          <span className="flex items-center gap-2 text-sm text-ink-2">
            <Avatar name={e.responsible.name} src={e.responsible.avatarUrl} size="xs" />
            <span className="max-w-[150px] truncate">{e.responsible.name}</span>
          </span>
        ) : (
          <span className="text-sm text-faint">Uso compartilhado</span>
        ),
    },
    { key: 'department', header: 'Departamento', hideBelow: 'lg', cell: (e) => <span className="text-sm text-ink-2">{e.department?.name}</span> },
    {
      key: 'condition',
      header: 'Estado',
      cell: (e) => <Badge tone={EQUIPMENT_CONDITION[e.condition].tone}>{EQUIPMENT_CONDITION[e.condition].label}</Badge>,
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      className: 'w-12',
      cell: (e) => (
        <Dropdown
          trigger={({ toggle, open }) => (
            <IconButton label={`Ações para ${e.name}`} size="sm" onClick={toggle} aria-expanded={open}>
              <MoreHorizontal className="h-4 w-4" />
            </IconButton>
          )}
          items={[
            {
              label: 'Editar',
              icon: <Pencil className="h-4 w-4" />,
              onSelect: () => {
                setEditing(e);
                setFormOpen(true);
              },
            },
            'separator',
            { label: 'Excluir', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(e) },
          ]}
        />
      ),
    });
  }

  const stats = summary.data;

  return (
    <>
      <PageHeader
        title="Equipamentos"
        description={canManage ? 'Inventário de patrimônio de TI, com responsável e estado de conservação.' : 'Consulta ao inventário de equipamentos da empresa.'}
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              Exportar
            </Button>
            {canManage && (
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                Cadastrar equipamento
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {[
          { label: 'Itens no inventário', value: stats?.total, onClick: clear },
          { label: 'Com responsável definido', value: stats?.inUse },
          {
            label: 'Em manutenção',
            value: stats?.maintenance,
            icon: <Wrench className="h-3.5 w-3.5" />,
            onClick: () => setCondition('manutencao'),
          },
          {
            label: 'Estado regular ou ruim',
            value: stats?.attention,
            hint: 'Candidatos a troca ou revisão preventiva',
          },
        ].map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={s.onClick}
            disabled={!s.onClick}
            className="focus-ring bg-surface px-5 py-4 text-left transition enabled:hover:bg-subtle/60 disabled:cursor-default"
          >
            <p className="flex items-center gap-1.5 text-sm text-muted">
              {s.icon}
              {s.hint ? (
                <Tooltip content={s.hint}>
                  <span className="underline decoration-line-strong decoration-dotted underline-offset-4">{s.label}</span>
                </Tooltip>
              ) : (
                s.label
              )}
            </p>
            {s.value === undefined ? <Skeleton className="mt-2 h-7 w-12" /> : <p className="num mt-1.5 text-[26px] font-semibold leading-none tracking-[-0.03em] text-ink">{s.value}</p>}
          </button>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <Toolbar>
          <SearchInput value={search} onChange={setSearch} placeholder="Nome, patrimônio, marca ou responsável" className="md:w-80" />
          <Select
            aria-label="Filtrar por categoria"
            value={category}
            onChange={(e) => setCategory(e.target.value as EquipmentCategory | '')}
            placeholder="Todas as categorias"
            options={options(EQUIPMENT_CATEGORY)}
            className="md:w-48"
          />
          <Select
            aria-label="Filtrar por estado"
            value={condition}
            onChange={(e) => setCondition(e.target.value as EquipmentCondition | '')}
            placeholder="Qualquer estado"
            options={options(EQUIPMENT_CONDITION)}
            className="md:w-44"
          />
          {hasFilters && (
            <Button variant="ghost" size="sm" className="md:ml-auto" icon={<FilterX className="h-4 w-4" />} onClick={clear}>
              Limpar filtros
            </Button>
          )}
        </Toolbar>
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : (
          <>
            <DataTable
              label="Equipamentos"
              columns={columns}
              rows={list.data?.items}
              loading={list.loading}
              refreshing={list.refreshing}
              rowKey={(e) => e.id}
              skeletonRows={prefs.pageSize}
              onRowClick={
                canManage
                  ? (e) => {
                      setEditing(e);
                      setFormOpen(true);
                    }
                  : undefined
              }
              mobileCard={(e) => (
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">{e.name}</p>
                      <p className="num text-xs text-muted">
                        {e.assetTag}, {e.brand} {e.model}
                      </p>
                    </div>
                    <Badge tone={EQUIPMENT_CONDITION[e.condition].tone}>{EQUIPMENT_CONDITION[e.condition].label}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {e.responsible?.name ?? 'Uso compartilhado'}, {e.department?.name}
                  </p>
                </div>
              )}
              empty={
                <EmptyState
                  icon={<Monitor />}
                  title="Nenhum equipamento encontrado"
                  description={hasFilters ? 'Nenhum item corresponde aos filtros. Tente outra combinação.' : 'O inventário está vazio.'}
                  action={
                    hasFilters && (
                      <Button variant="secondary" onClick={clear}>
                        Limpar filtros
                      </Button>
                    )
                  }
                />
              }
            />
            {list.data && list.data.total > 0 && (
              <div className="border-t border-line">
                <Pagination
                  page={list.data.page}
                  totalPages={list.data.totalPages}
                  total={list.data.total}
                  pageSize={list.data.pageSize}
                  onChange={setPage}
                  noun={['equipamento', 'equipamentos']}
                />
              </div>
            )}
          </>
        )}
      </section>

      {canManage && (
        <>
          <EquipmentFormModal
            open={formOpen}
            onClose={() => setFormOpen(false)}
            equipment={editing}
            departments={departments.data ?? []}
            employees={employees.data ?? []}
          />
          <ConfirmDialog
            open={!!deleting}
            onClose={() => setDeleting(null)}
            onConfirm={confirmDelete}
            loading={busy}
            title="Excluir equipamento?"
            description={
              <>
                <strong className="font-semibold text-ink">{deleting?.name}</strong> ({deleting?.assetTag}) sairá do inventário. Se houver
                chamados em andamento para ele, a exclusão será recusada.
              </>
            }
            confirmLabel="Excluir equipamento"
          />
        </>
      )}
    </>
  );
}
