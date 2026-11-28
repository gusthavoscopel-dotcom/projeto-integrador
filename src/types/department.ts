export type DepartmentIcon = 'building' | 'wallet' | 'users' | 'briefcase' | 'cpu' | 'truck' | 'megaphone' | 'scale';

export interface Department {
  id: string;
  name: string;
  code: string; // sigla curta, ex.: TI, RH
  description: string;
  managerId?: string; // funcionário responsável pelo setor
  location: string;
  icon: DepartmentIcon;
  createdAt: string;
}

export type DepartmentInput = Omit<Department, 'id' | 'createdAt'>;

/** Departamento com contadores calculados pela camada de serviço. */
export interface DepartmentWithStats extends Department {
  employeeCount: number;
  activeCount: number;
  openTickets: number;
}
