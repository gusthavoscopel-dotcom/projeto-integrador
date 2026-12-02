import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, LogOut, Menu, Settings, ShieldCheck, UserRound, Wrench, UserCog } from 'lucide-react';
import type { UserRole } from '@/types';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { ROLE_META } from '@/utils/meta';
import { cn } from '@/utils/cn';
import { Avatar, Dropdown, IconButton, Segmented } from '@/components/ui';
import { GlobalSearch } from './GlobalSearch';
import { Notifications } from './Notifications';

const ROLE_ICON = { admin: ShieldCheck, tecnico: Wrench, funcionario: UserRound };

/** Troca o perfil simulado e volta para a página inicial. */
export function useRoleSwitch() {
  const { switchRole } = useAuth();
  const user = useUser();
  const toast = useToast();
  const navigate = useNavigate();
  return (role: UserRole) => {
    if (role === user.role) return;
    switchRole(role)
      .then(() => {
        navigate('/');
        toast.info(`Visualizando como ${ROLE_META[role].label}`, 'O menu e as permissões foram ajustados para este perfil.');
      })
      .catch((err: Error) => toast.error('Não foi possível trocar de perfil', err.message));
  };
}

export function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const user = useUser();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const changeRole = useRoleSwitch();

  return (
    <header
      data-print-hide
      className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6"
    >
      <IconButton label="Abrir menu" onClick={onOpenMenu} className="lg:hidden">
        <Menu className="h-5 w-5" />
      </IconButton>

      <div className="min-w-0 flex-1">
        <GlobalSearch />
      </div>

      <div className="hidden items-center gap-2 xl:flex" title="Recurso de demonstração: alterna o perfil de acesso">
        <span className="text-xs text-faint">Perfil</span>
        <Segmented
          size="sm"
          ariaLabel="Simular perfil de acesso"
          value={user.role}
          onChange={changeRole}
          items={(Object.keys(ROLE_META) as UserRole[]).map((r) => ({ value: r, label: ROLE_META[r].short }))}
        />
      </div>

      <div className="flex items-center gap-1">
        <Notifications />
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <Dropdown
          width="w-64"
          trigger={({ open, toggle }) => (
            <button
              onClick={toggle}
              aria-expanded={open}
              aria-label="Menu do perfil"
              className={cn('focus-ring flex items-center gap-2.5 rounded-md py-1 pl-1 pr-1.5 transition hover:bg-subtle', open && 'bg-subtle')}
            >
              <Avatar name={user.name} size="md" />
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-sm font-semibold text-ink">{user.name}</span>
                <span className="block text-xs text-muted">{user.title}</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-faint md:block" />
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="flex items-center gap-3 px-2.5 pb-2.5 pt-2">
                <Avatar name={user.name} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>
              <div className="my-1 h-px bg-line" />
              <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-faint">Simular perfil de acesso</p>
              {(Object.keys(ROLE_META) as UserRole[]).map((role) => {
                const Icon = ROLE_ICON[role];
                return (
                  <button
                    key={role}
                    onClick={() => {
                      close();
                      changeRole(role);
                    }}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-2 hover:bg-subtle hover:text-ink"
                  >
                    <Icon className="h-4 w-4 text-muted" />
                    <span className="flex-1">{ROLE_META[role].label}</span>
                    {user.role === role && <Check className="h-4 w-4 text-brand-600" />}
                  </button>
                );
              })}
              <div className="my-1 h-px bg-line" />
              {[
                { label: 'Meu perfil', icon: UserCog, to: '/perfil' },
                { label: 'Configurações', icon: Settings, to: '/configuracoes' },
              ].map((i) => (
                <button
                  key={i.to}
                  onClick={() => {
                    close();
                    navigate(i.to);
                  }}
                  className="focus-ring flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  <i.icon className="h-4 w-4 text-muted" />
                  {i.label}
                </button>
              ))}
              <button
                onClick={async () => {
                  close();
                  await logout();
                  navigate('/login');
                }}
                className="focus-ring flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-400/10"
              >
                <LogOut className="h-4 w-4" />
                Sair
              </button>
            </div>
          )}
        </Dropdown>
      </div>
    </header>
  );
}
