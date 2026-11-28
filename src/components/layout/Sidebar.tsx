import { NavLink, useLocation } from 'react-router-dom';
import { ChevronsLeft, ChevronsRight, Settings } from 'lucide-react';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { ticketService } from '@/services/ticketService';
import { visibleSections, type NavItem } from '@/routes/navigation';
import { ROLE_META } from '@/utils/meta';
import { cn } from '@/utils/cn';
import { Avatar, Tooltip } from '@/components/ui';
import { Logo } from './Logo';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
}

function useCounters() {
  const user = useUser();
  const { data } = useAsync(
    async () => {
      const [all, mine, available] = await Promise.all([
        ticketService.countByStatus(),
        ticketService.countByStatus({ requesterId: user.employeeId }),
        ticketService.list({ status: 'aberto' }, 1, 1),
      ]);
      const active = (c: typeof all) => c.aberto + c.em_atendimento + c.em_analise;
      return {
        activeTickets: user.role === 'funcionario' ? active(mine) : active(all),
        availableTickets: available.total,
        myActiveTickets: active(mine),
      };
    },
    [user.role, user.employeeId],
    { watch: ['tickets'] },
  );
  return data;
}

export function Sidebar({ collapsed, onToggleCollapsed, onNavigate, mobile }: SidebarProps) {
  const { can } = useAuth();
  const user = useUser();
  const location = useLocation();
  const counters = useCounters();
  const sections = visibleSections(user.role, can);
  const compact = collapsed && !mobile;

  const isActive = (item: NavItem) => {
    if (item.end) return location.pathname === item.to;
    if (item.to === '/chamados') return location.pathname.startsWith('/chamados') && location.pathname !== '/chamados/novo';
    return location.pathname.startsWith(item.to);
  };

  const link = (item: NavItem) => {
    const active = isActive(item);
    const label = item.labelFor?.[user.role] ?? item.label;
    const count = item.counter ? counters?.[item.counter] : undefined;
    const Icon = item.icon;
    const content = (
      <NavLink
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'focus-ring group relative flex h-9 items-center gap-3 rounded-md text-base transition-colors',
          compact ? 'w-9 justify-center' : 'px-2.5',
          active ? 'bg-brand-50 font-semibold text-ink' : 'font-medium text-ink-2 hover:bg-subtle hover:text-ink',
        )}
      >
        {active && !compact && <span className="absolute -left-3 top-2 h-5 w-[3px] rounded-r-full bg-brand-600" />}
        <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-brand-600' : 'text-muted group-hover:text-ink-2')} strokeWidth={1.9} />
        {!compact && <span className="flex-1 truncate">{label}</span>}
        {!compact && !!count && (
          <span className={cn('num rounded px-1.5 text-2xs font-semibold leading-5', active ? 'bg-surface text-brand-700' : 'bg-subtle text-muted')}>
            {count}
          </span>
        )}
        {compact && !!count && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-brand-600" />}
      </NavLink>
    );
    return (
      <li key={item.to}>
        {compact ? (
          <Tooltip content={count ? `${label} (${count})` : label} side="right">
            {content}
          </Tooltip>
        ) : (
          content
        )}
      </li>
    );
  };

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-line bg-surface',
        mobile ? 'w-[272px]' : compact ? 'w-[68px]' : 'w-[248px]',
        'transition-[width] duration-200',
      )}
    >
      <div className={cn('flex h-14 shrink-0 items-center', compact ? 'justify-center' : 'px-5')}>
        <Logo compact={compact} />
      </div>

      <nav aria-label="Menu principal" className={cn('flex-1 overflow-y-auto pb-4 pt-2', compact ? 'px-3.5' : 'px-3')}>
        {sections.map((section, i) => (
          <div key={section.title ?? i} className={cn(i > 0 && 'mt-5')}>
            {section.title &&
              (compact ? (
                <div className="mx-auto mb-2 h-px w-6 bg-line" />
              ) : (
                <p className="mb-1.5 px-2.5 text-xs font-medium text-faint">{section.title}</p>
              ))}
            <ul className="space-y-0.5">{section.items.map(link)}</ul>
          </div>
        ))}
      </nav>

      <div className={cn('shrink-0 border-t border-line py-3', compact ? 'px-3.5' : 'px-3')}>
        <ul className="space-y-0.5">
          {link({ to: '/configuracoes', label: 'Configurações', icon: Settings })}
        </ul>
        <NavLink
          to="/perfil"
          onClick={onNavigate}
          className={cn(
            'focus-ring mt-2 flex items-center gap-2.5 rounded-md transition hover:bg-subtle',
            compact ? 'justify-center p-1' : 'p-2',
            location.pathname === '/perfil' && 'bg-subtle',
          )}
          title="Meu perfil"
        >
          <Avatar name={user.name} size="md" />
          {!compact && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{ROLE_META[user.role].label}</p>
            </div>
          )}
        </NavLink>
        {!mobile && (
          <button
            onClick={onToggleCollapsed}
            className={cn(
              'focus-ring mt-2 flex h-8 w-full items-center gap-2 rounded-md text-sm text-muted transition hover:bg-subtle hover:text-ink',
              compact ? 'justify-center' : 'px-2.5',
            )}
            aria-label={compact ? 'Expandir menu' : 'Recolher menu'}
          >
            {compact ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!compact && 'Recolher menu'}
          </button>
        )}
      </div>
    </aside>
  );
}
