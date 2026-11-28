import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, Download, FilterX, Plus } from 'lucide-react';
import type { TicketCategory, TicketFilters, TicketPriority, TicketStatus } from '@/types';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce, usePageTitle } from '@/hooks/useUtils';
import { ticketService, type TicketSort } from '@/services/ticketService';
import { departmentService } from '@/services/departmentService';
import { TICKET_PRIORITY, TICKET_STATUS, options } from '@/utils/meta';
import { useCategories } from '@/contexts/CategoriesContext';
import { formatDateTime } from '@/utils/format';
import { downloadCsv } from '@/utils/csv';
import { Button, ButtonLink, EmptyState, ErrorState, PageHeader, Pagination, SearchInput, Select, Toolbar } from '@/components/ui';
import { TicketTable } from '@/components/tickets/TicketTable';
import { StatusFilterFlow } from '@/components/tickets/StatusFilterFlow';

type StatusValue = TicketStatus | 'todos';

export default function TicketsPage() {
  const user = useUser();
  const { can } = useAuth();
  const toast = useToast();
  const categories = useCategories();
  const { prefs } = usePreferences();
  const seeAll = can('tickets.view_all');
  usePageTitle(seeAll ? 'Chamados' : 'Meus chamados');

  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as StatusValue) ?? 'todos';
  const priority = (params.get('prioridade') as TicketPriority) ?? '';
  const category = (params.get('categoria') as TicketCategory) ?? '';
  const departmentId = params.get('departamento') ?? '';
  const [search, setSearch] = useState(params.get('busca') ?? '');
  const [sort, setSort] = useState<TicketSort>('recentes');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 250);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value && value !== 'todos') next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  useEffect(() => setPage(1), [debounced, status, priority, category, departmentId, sort]);

  const base: TicketFilters = {
    search: debounced,
    priority: priority || undefined,
    category: category || undefined,
    departmentId: departmentId || undefined,
    requesterId: seeAll ? undefined : user.employeeId,
  };
  const filters: TicketFilters = { ...base, status: status === 'todos' ? undefined : status };

  const list = useAsync(
    () => ticketService.list(filters, page, prefs.pageSize, sort),
    [debounced, status, priority, category, departmentId, sort, page, prefs.pageSize, user.employeeId, seeAll],
    { watch: ['tickets'] },
  );
  const counts = useAsync(() => ticketService.countByStatus(base), [debounced, priority, category, departmentId, user.employeeId, seeAll], {
    watch: ['tickets'],
  });
  const departments = useAsync(() => departmentService.list(), [], { enabled: seeAll });

  const hasFilters = !!(search || priority || category || departmentId || status !== 'todos');
  const clear = () => {
    setSearch('');
    setParams(new URLSearchParams(), { replace: true });
  };

  async function exportCsv() {
    const rows = await ticketService.listAll(filters);
    downloadCsv(
      'chamados.csv',
      rows.map((t) => ({
        Número: t.number,
        Título: t.title,
        Solicitante: t.requester?.name ?? '',
        Departamento: t.department?.name ?? '',
        Categoria: categories.label(t.category),
        Prioridade: TICKET_PRIORITY[t.priority].label,
        Técnico: t.technician?.name ?? '',
        Status: TICKET_STATUS[t.status].label,
        Abertura: formatDateTime(t.createdAt),
      })),
    );
    toast.success('Planilha gerada', `${rows.length} chamados exportados.`);
  }

  return (
    <>
      <PageHeader
        title={seeAll ? 'Central de chamados' : 'Meus chamados'}
        description={
          seeAll
            ? 'Todas as solicitações de suporte técnico da empresa. Clique em uma etapa para filtrar.'
            : 'Acompanhe as solicitações que você abriu e consulte o histórico de atendimentos.'
        }
        actions={
          <>
            {seeAll && (
              <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv}>
                Exportar
              </Button>
            )}
            {can('tickets.create') && (
              <ButtonLink to="/chamados/novo" icon={<Plus className="h-4 w-4" />}>
                Abrir chamado
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="mb-4">
        <StatusFilterFlow value={status} onChange={(v) => setParam('status', v)} counts={counts.data} />
      </div>

      <section className="panel overflow-hidden">
        <Toolbar className="flex-wrap">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={seeAll ? 'Número do chamado, título ou funcionário' : 'Número ou título do chamado'}
            className="md:w-80"
          />
          <Select
            aria-label="Filtrar por prioridade"
            value={priority}
            onChange={(e) => setParam('prioridade', e.target.value)}
            placeholder="Qualquer prioridade"
            options={options(TICKET_PRIORITY)}
            className="md:w-48"
          />
          <Select
            aria-label="Filtrar por categoria"
            value={category}
            onChange={(e) => setParam('categoria', e.target.value)}
            placeholder="Todas as categorias"
            options={categories.all.map((c) => ({ value: c.id, label: c.active ? c.name : `${c.name} (desativada)` }))}
            className="md:w-48"
          />
          {seeAll && (
            <Select
              aria-label="Filtrar por departamento"
              value={departmentId}
              onChange={(e) => setParam('departamento', e.target.value)}
              placeholder="Todos os departamentos"
              options={(departments.data ?? []).map((d) => ({ value: d.id, label: d.name }))}
              className="md:w-52"
            />
          )}
          <div className="flex items-center gap-2 md:ml-auto">
            {hasFilters && (
              <Button variant="ghost" size="sm" icon={<FilterX className="h-4 w-4" />} onClick={clear}>
                Limpar
              </Button>
            )}
            <Select
              aria-label="Ordenar"
              value={sort}
              onChange={(e) => setSort(e.target.value as TicketSort)}
              options={[
                { value: 'recentes', label: 'Mais recentes' },
                { value: 'antigos', label: 'Mais antigos' },
                { value: 'prioridade', label: 'Maior prioridade' },
              ]}
              className="w-40"
            />
          </div>
        </Toolbar>

        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : (
          <>
            <TicketTable
              rows={list.data?.items}
              loading={list.loading}
              refreshing={list.refreshing}
              skeletonRows={prefs.pageSize}
              hide={seeAll ? [] : ['requester', 'department']}
              empty={
                <EmptyState
                  icon={<ClipboardList />}
                  title={hasFilters ? 'Nenhum chamado encontrado' : 'Nenhum chamado por aqui'}
                  description={
                    hasFilters
                      ? 'Nenhum chamado corresponde aos filtros. Ajuste a pesquisa ou veja todos os status.'
                      : 'Quando alguém precisar de suporte, os chamados aparecem nesta lista.'
                  }
                  action={
                    hasFilters ? (
                      <Button variant="secondary" onClick={clear}>
                        Limpar filtros
                      </Button>
                    ) : (
                      can('tickets.create') && <ButtonLink to="/chamados/novo">Abrir chamado</ButtonLink>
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
                  noun={['chamado', 'chamados']}
                />
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}
