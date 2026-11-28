import type { Department, DepartmentInput, DepartmentWithStats, EmployeeView } from '@/types';
import { hasErrors } from '@/utils/validators';
import { isActive } from '@/utils/metrics';
import { ApiError, simulate } from './api';
import { db } from './db';
import { validateDepartment } from './validation';

function withStats(d: Department): DepartmentWithStats {
  const members = db.employees.all().filter((e) => e.departmentId === d.id);
  return {
    ...d,
    employeeCount: members.length,
    activeCount: members.filter((e) => e.status === 'ativo').length,
    openTickets: db.tickets.all().filter((t) => t.departmentId === d.id && isActive(t.status)).length,
  };
}

export const departmentService = {
  /** TODO(API): GET /departments?include=stats */
  list(): Promise<DepartmentWithStats[]> {
    return simulate(() => db.departments.all().map(withStats).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
  },

  /** TODO(API): GET /departments/:id */
  getById(id: string): Promise<DepartmentWithStats> {
    return simulate(() => {
      const d = db.departments.get(id);
      if (!d) throw new ApiError('Departamento não encontrado.', 404);
      return withStats(d);
    });
  },

  /** TODO(API): GET /departments/:id/employees */
  members(id: string): Promise<EmployeeView[]> {
    return simulate(() => {
      const d = db.departments.get(id);
      return db.employees
        .all()
        .filter((e) => e.departmentId === id)
        .sort((a, b) => (a.id === d?.managerId ? -1 : b.id === d?.managerId ? 1 : a.name.localeCompare(b.name, 'pt-BR')))
        .map((e) => ({ ...e, department: d ? { id: d.id, name: d.name, code: d.code } : undefined }));
    });
  },

  /** TODO(API): POST /departments */
  create(input: DepartmentInput): Promise<DepartmentWithStats> {
    return simulate(() => {
      if (hasErrors(validateDepartment(input))) throw new ApiError('Revise os campos destacados.', 422);
      if (db.departments.all().some((d) => d.code.toUpperCase() === input.code.toUpperCase()))
        throw new ApiError('Já existe um departamento com esta sigla.', 409, 'code');
      const dep: Department = {
        ...input,
        code: input.code.toUpperCase(),
        id: `dep-${Date.now().toString(36)}`,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      db.departments.insert(dep);
      return withStats(dep);
    });
  },

  /** TODO(API): PUT /departments/:id */
  update(id: string, input: DepartmentInput): Promise<DepartmentWithStats> {
    return simulate(() => {
      if (hasErrors(validateDepartment(input))) throw new ApiError('Revise os campos destacados.', 422);
      if (db.departments.all().some((d) => d.id !== id && d.code.toUpperCase() === input.code.toUpperCase()))
        throw new ApiError('Já existe um departamento com esta sigla.', 409, 'code');
      const updated = db.departments.update(id, { ...input, code: input.code.toUpperCase() });
      if (!updated) throw new ApiError('Departamento não encontrado.', 404);
      return withStats(updated);
    });
  },

  /** TODO(API): DELETE /departments/:id */
  remove(id: string): Promise<void> {
    return simulate(() => {
      const count = db.employees.all().filter((e) => e.departmentId === id).length;
      if (count > 0)
        throw new ApiError(
          `Este departamento tem ${count} ${count === 1 ? 'funcionário' : 'funcionários'}. Transfira-os para outro setor antes de excluir.`,
          409,
        );
      db.departments.remove(id);
    });
  },
};
