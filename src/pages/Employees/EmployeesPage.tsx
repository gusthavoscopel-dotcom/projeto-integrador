import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, FilterX, MoreHorizontal, Pencil, Trash2, UserPlus, Users } from 'lucide-react';
import type { EmployeeStatus, EmployeeView } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce, usePageTitle } from '@/hooks/useUtils';
import { useToast } from '@/contexts/ToastContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { employeeService } from '@/services/employeeService';
import { departmentService } from '@/services/departmentService';
import { formatDate } from '@/utils/format';
import { downloadCsv } from '@/utils/csv';
import {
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
  PersonCell,
  SearchInput,
  Segmented,
  Select,
  Toolbar,
  type Column,
} from '@/components/ui';
import { EmployeeFormModal } from '@/components/employees/EmployeeFormModal';
import { EmployeeDetailDrawer } from '@/components/employees/EmployeeDetailDrawer';

type StatusFilter = 'todos' | EmployeeStatus;

export default function EmployeesPage() {
  usePageTitle('Funcionários');
  const toast = useToast();
  const { prefs } = usePreferences();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState(params.get('departamento') ?? '');
  const [status, setStatus] = useState<StatusFilter>((params.get('situacao') as StatusFilter) ?? 'todos');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeView | null>(null);
  const [viewing, setViewing] = useState<EmployeeView | null>(null);
  const [deleting, setDeleting] = useState<EmployeeView | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => setPage(1), [debounced, departmentId, status]);

  const filters = { search: debounced, departmentId: departmentId || undefined, status: status === 'todos' ? undefined : status };
  const list = useAsync(() => employeeService.list(filters, page, prefs.pageSize), [debounced, departmentId, status, page, prefs.pageSize], {
    watch: ['employees'],
  });
  const departments = useAsync(() => departmentService.list(), [], { watch: ['departments'] });

  // Abre o detalhe vindo da busca global (?ver=emp-01)
  const verId = params.get('ver');
  useEffect(() => {
    if (!verId) return;
    employeeService.getById(verId).then(setViewing).catch(() => toast.error('Funcionário não encontrado'));
    params.delete('ver');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verId]);

  const hasFilters = !!(search || departmentId || status !== 'todos');
  const clearFilters = () => {
    setSearch('');
    setDepartmentId('');
    setStatus('todos');
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (e: EmployeeView) => {
    setViewing(null);
    setEditing(e);
    setFormOpen(true);
  };

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await employeeService.remove(deleting.id);
      toast.success('Funcionário excluído', `${deleting.name} foi removido(a) do cadastro.`);
      setDeleting(null);
      setViewing(null);
    } catch (err) {
      toast.error('Não foi possível excluir', (err as Error).message);
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function exportCsv() {
    const all = await employeeService.list(filters, 1, 10_000);
    downloadCsv(
      'funcionarios.csv',
      all.items.map((e) => ({
        Nome: e.name,
        CPF: e.cpf,
        'E-mail': e.email,
        Telefone: e.phone,
        Departamento: e.department?.name ?? '',
        Cargo: e.role,
        Admissão: formatDate(e.admissionDate),
        Situação: e.status === 'ativo' ? 'Ativo' : 'Inativo',
      })),
    );
    toast.success('Planilha gerada', `${all.total} funcionários exportados em CSV.`);
  }

  const columns: Column<EmployeeView>[] = [
    {
      key: 'name',
      header: 'Funcionário',
      cell: (e) => (
        <div className="min-w-[220px]">
          <PersonCell name={e.name} detail={e.email} src={e.avatarUrl} />
        </div>
      ),
    },
    { key: 'cpf', header: 'CPF', hideBelow: 'xl', cell: (e) => <span className="num whitespace-nowrap text-sm text-ink-2">{e.cpf}</span> },
    { key: 'phone', header: 'Telefone', hideBelow: 'xl', cell: (e) => <span className="num whitespace-nowrap text-sm text-ink-2">{e.phone}</span> },
    { key: 'department', header: 'Departamento', cell: (e) => <span className="text-sm text-ink-2">{e.department?.name}</span> },
    { key: 'role', header: 'Cargo', hideBelow: 'lg', cell: (e) => <span className="text-sm text-ink-2">{e.role}</span> },
    {
      key: 'admission',
      header: 'Admissão',
      hideBelow: 'xl',
      cell: (e) => <span className="num whitespace-nowrap text-sm text-muted">{formatDate(e.admissionDate)}</span>,
    },
    {
      key: 'status',
      header: 'Situação',
      cell: (e) => (
        <Badge tone={e.status === 'ativo' ? 'green' : 'slate'} dot>
          {e.status === 'ativo' ? 'Ativo' : 'Inativo'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      className: 'w-12',
      cell: (e) => (
        <div onClick={(ev) => ev.stopPropagation()}>
          <Dropdown
            trigger={({ toggle, open }) => (
              <IconButton label={`Ações para ${e.name}`} size="sm" onClick={toggle} aria-expanded={open}>
                <MoreHorizontal className="h-4 w-4" />
              </IconButton>
            )}
            items={[
              { label: 'Ver detalhes', icon: <Eye className="h-4 w-4" />, onSelect: () => setViewing(e) },
              { label: 'Editar', icon: <Pencil className="h-4 w-4" />, onSelect: () => openEdit(e) },
              'separator',
              { label: 'Excluir', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(e) },
            ]}
          />
        </div>
      ),
    },
  ];

  const total = list.data?.total;

  return (
    <>
      <PageHeader
        title="Funcionários"
        description="Cadastro de colaboradores, com departamento, cargo e situação."
        actions={
          <>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
              Exportar
            </Button>
            <Button icon={<UserPlus className="h-4 w-4" />} onClick={openCreate}>
              Cadastrar funcionário
            </Button>
          </>
        }
      />

      <section className="panel overflow-hidden">
        <Toolbar>
          <SearchInput value={search} onChange={setSearch} placeholder="Pesquisar por nome, e-mail, cargo ou CPF" className="md:w-80" />
          <Select
            aria-label="Filtrar por departamento"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            placeholder="Todos os departamentos"
            options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
            className="md:w-56"
          />
          <Segmented
            ariaLabel="Filtrar por situação"
            value={status}
            onChange={setStatus}
            items={[
              { value: 'todos', label: 'Todos' },
              { value: 'ativo', label: 'Ativos' },
              { value: 'inativo', label: 'Inativos' },
            ]}
          />
          <div className="flex items-center gap-3 md:ml-auto">
            {hasFilters && (
              <Button variant="ghost" size="sm" icon={<FilterX className="h-4 w-4" />} onClick={clearFilters}>
                Limpar filtros
              </Button>
            )}
            {total !== undefined && (
              <span className="num whitespace-nowrap text-sm text-muted">
                {total} {total === 1 ? 'resultado' : 'resultados'}
              </span>
            )}
          </div>
        </Toolbar>

        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : (
          <>
            <DataTable
              label="Funcionários"
              columns={columns}
              rows={list.data?.items}
              loading={list.loading}
              refreshing={list.refreshing}
              rowKey={(e) => e.id}
              onRowClick={setViewing}
              skeletonRows={prefs.pageSize}
              mobileCard={(e) => (
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <PersonCell name={e.name} detail={`${e.role}, ${e.department?.name}`} src={e.avatarUrl} />
                  </div>
                  <Badge tone={e.status === 'ativo' ? 'green' : 'slate'} dot>
                    {e.status === 'ativo' ? 'Ativo' : 'Inativo'}
                  </Badge>
                </div>
              )}
              empty={
                hasFilters ? (
                  <EmptyState
                    icon={<Users />}
                    title="Nenhum funcionário encontrado"
                    description="Ninguém corresponde aos filtros aplicados. Ajuste a pesquisa ou limpe os filtros."
                    action={
                      <Button variant="secondary" onClick={clearFilters}>
                        Limpar filtros
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={<Users />}
                    title="Nenhum funcionário cadastrado"
                    description="Cadastre o primeiro colaborador para começar a montar os departamentos."
                    action={<Button onClick={openCreate}>Cadastrar funcionário</Button>}
                  />
                )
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
                  noun={['funcionário', 'funcionários']}
                />
              </div>
            )}
          </>
        )}
      </section>

      <EmployeeFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        employee={editing}
        departments={departments.data ?? []}
      />
      <EmployeeDetailDrawer employee={viewing} onClose={() => setViewing(null)} onEdit={openEdit} onDelete={setDeleting} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={deleteBusy}
        title="Excluir funcionário?"
        description={
          <>
            <strong className="font-semibold text-ink">{deleting?.name}</strong> será removido(a) do cadastro. Os chamados que essa pessoa abriu continuam no histórico.
          </>
        }
        confirmLabel="Excluir funcionário"
      />
    </>
  );
}
