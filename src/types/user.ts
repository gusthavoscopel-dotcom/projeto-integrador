export type UserRole = 'admin' | 'tecnico' | 'funcionario';

/** Permissões granulares usadas para montar menus e proteger rotas. */
export type Permission =
  | 'dashboard.view'
  | 'employees.manage'
  | 'departments.manage'
  | 'equipment.view'
  | 'equipment.manage'
  | 'tickets.view_all'
  | 'tickets.create'
  | 'tickets.attend'
  | 'reports.view'
  | 'users.manage'
  | 'categories.manage'
  | 'settings.manage';

export interface SessionUser {
  id: string; // id do usuário (conta)
  employeeId: string; // vínculo com o cadastro de funcionários
  name: string;
  email: string;
  role: UserRole;
  title: string; // cargo exibido no header
}

export type RolePermissions = Record<UserRole, Permission[]>;

/** Conta de acesso ao sistema (entidade "Usuários": login, senha e perfil). */
export interface UserAccount {
  id: string;
  employeeId: string; // todo usuário é um funcionário cadastrado
  email: string; // login
  role: UserRole;
  active: boolean;
  /** SOMENTE na demonstração. No sistema real a senha fica no back-end, com hash. */
  password: string;
  mustChangePassword?: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export type UserAccountInput = Pick<UserAccount, 'employeeId' | 'email' | 'role' | 'active'>;

export interface UserAccountView extends Omit<UserAccount, 'password'> {
  employee?: { id: string; name: string; role: string; avatarUrl?: string; departmentName?: string; status: string };
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  link?: string;
  kind: 'ticket' | 'system' | 'employee';
  audience: UserRole[];
  /** Quando preenchido, a notificação é só para este funcionário. */
  employeeId?: string;
}

export interface CompanyInfo {
  legalName: string;
  tradeName: string;
  cnpj: string;
  email: string;
  phone: string;
  address: string;
  city: string;
}

export interface Preferences {
  theme: 'light' | 'dark' | 'system';
  accent: 'azul' | 'indigo' | 'petroleo';
  density: 'comfortable' | 'compact';
  pageSize: number;
  emailNotifications: boolean;
  pushNotifications: boolean;
  weeklySummary: boolean;
  soundOnNewTicket: boolean;
}
