export type EmployeeStatus = 'ativo' | 'inativo';

export interface Employee {
  id: string;
  name: string;
  cpf: string; // formato 000.000.000-00 (fictício)
  email: string;
  phone: string; // formato (00) 00000-0000
  departmentId: string;
  role: string; // cargo
  admissionDate: string; // ISO yyyy-mm-dd
  status: EmployeeStatus;
  avatarUrl?: string; // data URL ou URL do back-end
}

/** Dados enviados ao criar/editar — sem campos gerados pelo servidor. */
export type EmployeeInput = Omit<Employee, 'id'>;

export interface EmployeeFilters {
  search?: string;
  departmentId?: string;
  status?: EmployeeStatus;
}

export interface EmployeeView extends Employee {
  department?: { id: string; name: string; code: string };
}
