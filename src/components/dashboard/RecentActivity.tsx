import { Link } from 'react-router-dom';
import { Activity } from 'lucide-react';
import type { ActivityItem } from '@/services/reportService';
import type { TicketStatus } from '@/types';
import { TICKET_STATUS } from '@/utils/meta';
import { formatRelative } from '@/utils/format';
import { Avatar, EmptyState } from '@/components/ui';

function describe(a: ActivityItem): string {
  switch (a.type) {
    case 'created':
      return 'abriu';
    case 'assigned':
      return a.to ? 'atribuiu' : 'assumiu';
    case 'status_changed':
      return `moveu para ${TICKET_STATUS[a.to as TicketStatus]?.label.toLowerCase()}`;
    case 'comment':
      return 'comentou em';
    case 'diagnosis':
      return 'registrou diagnóstico em';
    case 'solution':
      return 'resolveu';
    case 'closed':
      return 'encerrou';
    default:
      return 'atualizou';
  }
}

export function RecentActivity({ items }: { items: ActivityItem[] }) {
  if (!items.length) return <EmptyState compact icon={<Activity />} title="Sem atividades recentes" />;
  return (
    <ul className="space-y-4">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3">
          <Avatar name={a.authorName} size="sm" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="text-ink-2">
              <span className="font-semibold text-ink">{a.authorName.split(' ')[0]}</span> {describe(a)}{' '}
              <Link to={`/chamados/${a.ticketId}`} className="focus-ring num rounded font-medium text-brand-600 hover:underline">
                {a.ticketNumber}
              </Link>
            </p>
            <p className="truncate text-xs text-muted">{a.ticketTitle}</p>
          </div>
          <span className="shrink-0 text-xs text-faint">{formatRelative(a.createdAt)}</span>
        </li>
      ))}
    </ul>
  );
}
