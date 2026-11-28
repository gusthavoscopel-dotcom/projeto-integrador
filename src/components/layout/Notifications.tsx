import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, ClipboardList, Settings2, UserPlus } from 'lucide-react';
import { useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { notificationService } from '@/services/notificationService';
import { formatRelative } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Dropdown, EmptyState, Skeleton } from '@/components/ui';

const KIND_ICON = { ticket: ClipboardList, employee: UserPlus, system: Settings2 };

export function Notifications() {
  const user = useUser();
  const navigate = useNavigate();
  const { data, loading } = useAsync(() => notificationService.list(user), [user.id], { watch: ['notifications'] });
  const unread = data?.filter((n) => !n.read).length ?? 0;

  return (
    <Dropdown
      width="w-[min(92vw,380px)]"
      trigger={({ open, toggle }) => (
        <button
          onClick={toggle}
          aria-expanded={open}
          aria-label={unread ? `Notificações, ${unread} não lidas` : 'Notificações'}
          className={cn(
            'focus-ring relative flex h-9 w-9 items-center justify-center rounded-md text-muted transition hover:bg-subtle hover:text-ink',
            open && 'bg-subtle text-ink',
          )}
        >
          <Bell className="h-[18px] w-[18px]" />
          {unread > 0 && (
            <span className="num absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div className="-m-1">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notificações</p>
            {unread > 0 && (
              <button
                onClick={() => notificationService.markAllRead(user)}
                className="focus-ring rounded text-xs font-medium text-brand-600 hover:underline"
              >
                Marcar todas como lidas
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : !data?.length ? (
              <EmptyState compact icon={<BellOff />} title="Tudo em dia" description="Você não tem notificações no momento." />
            ) : (
              <ul className="divide-y divide-line">
                {data.map((n) => {
                  const Icon = KIND_ICON[n.kind];
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => {
                          if (!n.read) notificationService.markRead(n.id);
                          if (n.link) {
                            close();
                            navigate(n.link);
                          }
                        }}
                        className={cn('flex w-full gap-3 px-4 py-3 text-left transition hover:bg-subtle', !n.read && 'bg-brand-50/40')}
                      >
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span className={cn('flex-1 text-sm', n.read ? 'text-ink-2' : 'font-semibold text-ink')}>{n.title}</span>
                            {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" aria-label="Não lida" />}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted">{n.description}</span>
                          <span className="mt-1 block text-xs text-faint">{formatRelative(n.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Dropdown>
  );
}
