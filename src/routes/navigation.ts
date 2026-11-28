import {
  BarChart3,
  Building2,
  ClipboardList,
  Headset,
  LayoutGrid,
  Monitor,
  PlusSquare,
  Tags,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Permission, UserRole } from '@/types';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Mostra o item somente para quem tem esta permissão. */
  permission?: Permission;
  /** Restringe a perfis específicos (além da permissão). */
  roles?: UserRole[];
  /** Rótulo alternativo por perfil. */
  labelFor?: Partial<Record<UserRole, string>>;
  counter?: 'activeTickets' | 'availableTickets' | 'myActiveTickets';
  end?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [{ to: '/', label: 'Visão geral', icon: LayoutGrid, end: true, labelFor: { funcionario: 'Início' } }],
  },
  {
    title: 'Gestão',
    items: [
      { to: '/funcionarios', label: 'Funcionários', icon: Users, permission: 'employees.manage' },
      { to: '/departamentos', label: 'Departamentos', icon: Building2, permission: 'departments.manage' },
      { to: '/equipamentos', label: 'Equipamentos', icon: Monitor, permission: 'equipment.view' },
    ],
  },
  {
    title: 'Suporte',
    items: [
      { to: '/chamados/novo', label: 'Abrir chamado', icon: PlusSquare, permission: 'tickets.create', roles: ['funcionario'] },
      {
        to: '/chamados',
        label: 'Chamados',
        icon: ClipboardList,
        labelFor: { funcionario: 'Meus chamados' },
        counter: 'activeTickets',
        end: false,
      },
      { to: '/atendimentos', label: 'Atendimentos', icon: Headset, permission: 'tickets.attend', counter: 'availableTickets' },
    ],
  },
  {
    title: 'Análise',
    items: [{ to: '/relatorios', label: 'Relatórios', icon: BarChart3, permission: 'reports.view' }],
  },
  {
    title: 'Administração',
    items: [
      { to: '/usuarios', label: 'Usuários', icon: UserCog, permission: 'users.manage' },
      { to: '/categorias', label: 'Categorias', icon: Tags, permission: 'categories.manage' },
    ],
  },
];

export function visibleSections(role: UserRole, can: (p: Permission) => boolean): NavSection[] {
  return NAV_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((i) => (!i.permission || can(i.permission)) && (!i.roles || i.roles.includes(role))),
  })).filter((s) => s.items.length > 0);
}
