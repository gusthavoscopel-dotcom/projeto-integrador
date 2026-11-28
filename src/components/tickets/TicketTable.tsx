import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Paperclip, UserX } from 'lucide-react';
import type { TicketView } from '@/types';
import { formatDateTime, formatRelative } from '@/utils/format';
import { Avatar, DataTable, PersonCell, Tooltip, type Column } from '@/components/ui';
import { CategoryLabel, PriorityBadge, StatusBadge } from './TicketBadges';

type ColumnKey = 'number' | 'title' | 'requester' | 'department' | 'category' | 'priority' | 'technician' | 'createdAt' | 'status';

interface TicketTableProps {
  rows: TicketView[] | undefined;
  loading?: boolean;
  refreshing?: boolean;
  empty?: ReactNode;
  hide?: ColumnKey[];
  skeletonRows?: number;
}

export function TicketTable({ rows, loading, refreshing, empty, hide = [], skeletonRows }: TicketTableProps) {
  const navigate = useNavigate();

  const all: (Column<TicketView> & { key: ColumnKey })[] = [
    {
      key: 'number',
      header: 'Nº',
      className: 'w-[112px]',
      cell: (t) => <span className="num whitespace-nowrap text-sm font-medium text-muted">{t.number}</span>,
    },
    {
      key: 'title',
      header: 'Chamado',
      cell: (t) => (
        <div className="min-w-[220px] max-w-[360px]">
          <p className="flex items-center gap-1.5 truncate font-medium text-ink group-hover:text-brand-700">
            <span className="truncate">{t.title}</span>
            {t.attachments.length > 0 && <Paperclip className="h-3.5 w-3.5 shrink-0 text-faint" aria-label="Com anexo" />}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted">
            {hide.includes('number') ? (
              <span className="num">{t.number}</span>
            ) : t.equipment ? (
              `${t.equipment.name}, ${t.equipment.assetTag}`
            ) : (
              t.department?.name
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'requester',
      header: 'Solicitante',
      hideBelow: 'lg',
      cell: (t) => (t.requester ? <PersonCell name={t.requester.name} detail={t.department?.name} size="sm" /> : '—'),
    },
    {
      key: 'department',
      header: 'Departamento',
      hideBelow: '2xl',
      cell: (t) => <span className="text-sm text-ink-2">{t.department?.name}</span>,
    },
    { key: 'category', header: 'Categoria', hideBelow: '2xl', cell: (t) => <CategoryLabel category={t.category} /> },
    { key: 'priority', header: 'Prioridade', cell: (t) => <PriorityBadge priority={t.priority} /> },
    {
      key: 'technician',
      header: 'Técnico',
      hideBelow: 'lg',
      cell: (t) =>
        t.technician ? (
          <Tooltip content={t.technician.name}>
            <span className="flex items-center gap-2 text-sm text-ink-2">
              <Avatar name={t.technician.name} size="xs" />
              <span className="max-w-[110px] truncate">{t.technician.name.split(' ')[0]}</span>
            </span>
          </Tooltip>
        ) : (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-faint">
            <UserX className="h-3.5 w-3.5" /> Sem técnico
          </span>
        ),
    },
    {
      key: 'createdAt',
      header: 'Abertura',
      hideBelow: 'lg',
      cell: (t) => (
        <Tooltip content={formatDateTime(t.createdAt)}>
          <span className="whitespace-nowrap text-sm text-muted">{formatRelative(t.createdAt)}</span>
        </Tooltip>
      ),
    },
    { key: 'status', header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
  ];

  return (
    <DataTable
      label="Lista de chamados"
      columns={all.filter((c) => !hide.includes(c.key))}
      rows={rows}
      rowKey={(t) => t.id}
      loading={loading}
      refreshing={refreshing}
      skeletonRows={skeletonRows}
      onRowClick={(t) => navigate(`/chamados/${t.id}`)}
      empty={empty}
      mobileCard={(t) => (
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="num text-xs font-medium text-muted">{t.number}</span>
            <StatusBadge status={t.status} />
          </div>
          <p className="mt-1.5 font-medium text-ink">{t.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <PriorityBadge priority={t.priority} />
            <CategoryLabel category={t.category} />
            <span className="text-xs text-muted">{formatRelative(t.createdAt)}</span>
          </div>
          {t.requester && !hide.includes('requester') && (
            <p className="mt-2 text-xs text-muted">
              {t.requester.name}, {t.department?.name}
            </p>
          )}
        </div>
      )}
    />
  );
}
