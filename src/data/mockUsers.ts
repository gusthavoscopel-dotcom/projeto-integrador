import type { AppNotification, CompanyInfo, Preferences, RolePermissions, SessionUser, UserRole } from '@/types/user';

/** Contas de demonstração — uma por perfil de acesso. */
export const mockUsers: Record<UserRole, SessionUser> = {
  admin: {
    id: 'usr-01',
    employeeId: 'emp-01',
    name: 'Mariana Costa',
    email: 'mariana.costa@aurora.com.br',
    role: 'admin',
    title: 'Coordenadora de TI',
  },
  tecnico: {
    id: 'usr-02',
    employeeId: 'emp-02',
    name: 'Rafael Lima',
    email: 'rafael.lima@aurora.com.br',
    role: 'tecnico',
    title: 'Analista de Suporte',
  },
  funcionario: {
    id: 'usr-07',
    employeeId: 'emp-07',
    name: 'Juliana Alves',
    email: 'juliana.alves@aurora.com.br',
    role: 'funcionario',
    title: 'Analista Financeira',
  },
};

export const DEMO_PASSWORD = 'demo1234';

export const defaultPermissions: RolePermissions = {
  admin: [
    'dashboard.view',
    'employees.manage',
    'departments.manage',
    'equipment.view',
    'equipment.manage',
    'tickets.view_all',
    'tickets.create',
    'tickets.attend',
    'reports.view',
    'users.manage',
    'categories.manage',
    'settings.manage',
  ],
  tecnico: ['dashboard.view', 'equipment.view', 'tickets.view_all', 'tickets.create', 'tickets.attend'],
  funcionario: ['dashboard.view', 'tickets.create'],
};

export const PERMISSION_LABELS: Record<string, { label: string; description: string }> = {
  'dashboard.view': { label: 'Visão geral', description: 'Ver indicadores da página inicial' },
  'employees.manage': { label: 'Gerenciar funcionários', description: 'Cadastrar, editar e excluir colaboradores' },
  'departments.manage': { label: 'Gerenciar departamentos', description: 'Criar setores e ver integrantes' },
  'equipment.view': { label: 'Ver equipamentos', description: 'Consultar o inventário de equipamentos' },
  'equipment.manage': { label: 'Gerenciar equipamentos', description: 'Cadastrar, editar e excluir equipamentos' },
  'tickets.view_all': { label: 'Ver todos os chamados', description: 'Acessar chamados de qualquer setor' },
  'tickets.create': { label: 'Abrir chamados', description: 'Registrar novas solicitações de suporte' },
  'tickets.attend': { label: 'Atender chamados', description: 'Assumir, atualizar e encerrar atendimentos' },
  'reports.view': { label: 'Relatórios', description: 'Ver e exportar relatórios gerenciais' },
  'users.manage': { label: 'Gerenciar usuários', description: 'Criar contas de acesso, definir perfil e bloquear' },
  'categories.manage': { label: 'Gerenciar categorias', description: 'Cadastrar a classificação dos chamados' },
  'settings.manage': { label: 'Configurações do sistema', description: 'Alterar dados da empresa e permissões' },
};

export const defaultCompany: CompanyInfo = {
  legalName: 'Aurora Distribuidora de Alimentos Ltda.',
  tradeName: 'Aurora Distribuidora',
  cnpj: '11.222.333/0001-81',
  email: 'contato@aurora.com.br',
  phone: '(27) 3763-4100',
  address: 'Rodovia BR-101 Norte, km 64 — Distrito Industrial',
  city: 'São Mateus — ES',
};

export const defaultPreferences: Preferences = {
  theme: 'light',
  accent: 'azul',
  density: 'comfortable',
  pageSize: 10,
  emailNotifications: true,
  pushNotifications: true,
  weeklySummary: false,
  soundOnNewTicket: false,
};

export function buildMockNotifications(now = new Date()): AppNotification[] {
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
  return [
    {
      id: 'ntf-1',
      title: 'Chamado urgente sem técnico',
      description: 'Há chamados urgentes aguardando atendimento na fila.',
      createdAt: ago(12),
      read: false,
      link: '/atendimentos',
      kind: 'ticket',
      audience: ['admin', 'tecnico'],
    },
    {
      id: 'ntf-2',
      title: 'Seu chamado foi atualizado',
      description: 'O técnico registrou uma nova observação.',
      createdAt: ago(48),
      read: false,
      link: '/chamados',
      kind: 'ticket',
      audience: ['funcionario'],
    },
    {
      id: 'ntf-3',
      title: 'Novo colaborador cadastrado',
      description: 'Natália Ramos foi adicionada ao Operacional.',
      createdAt: ago(60 * 5),
      read: false,
      link: '/funcionarios',
      kind: 'employee',
      audience: ['admin'],
    },
    {
      id: 'ntf-4',
      title: 'Equipamento em manutenção',
      description: 'Impressora Financeiro enviada para assistência.',
      createdAt: ago(60 * 26),
      read: true,
      link: '/equipamentos',
      kind: 'system',
      audience: ['admin', 'tecnico'],
    },
    {
      id: 'ntf-5',
      title: 'Backup concluído',
      description: 'O backup semanal do servidor de arquivos terminou sem erros.',
      createdAt: ago(60 * 50),
      read: true,
      kind: 'system',
      audience: ['admin'],
    },
    {
      id: 'ntf-6',
      title: 'Manutenção programada',
      description: 'A rede ficará indisponível sábado, das 8h às 10h.',
      createdAt: ago(60 * 72),
      read: true,
      kind: 'system',
      audience: ['admin', 'tecnico', 'funcionario'],
    },
  ];
}
