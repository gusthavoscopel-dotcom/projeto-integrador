import type { Employee, EmployeeFilters, EmployeeInput, EmployeeView, Paginated } from '@/types';
import { normalize } from '@/utils/format';
import { onlyDigits } from '@/utils/masks';
import { hasErrors } from '@/utils/validators';
import { ApiError, paginate, simulate } from './api';
import { db, technicianIds } from './db';
import { validateEmployee } from './validation';

function toView(e: Employee): EmployeeView {
  const d = db.departments.get(e.departmentId);
  return { ...e, department: d ? { id: d.id, name: d.name, code: d.code } : undefined };
}

function applyFilters(list: Employee[], f: EmployeeFilters = {}) {
  const q = f.search ? normalize(f.search.trim()) : '';
  const qDigits = onlyDigits(f.search ?? '');
  return list.filter((e) => {
    if (f.departmentId && e.departmentId !== f.departmentId) return false;
    if (f.status && e.status !== f.status) return false;
    if (q) {
      const hit =
        normalize(e.name).includes(q) ||
        normalize(e.email).includes(q) ||
        normalize(e.role).includes(q) ||
        (qDigits.length >= 3 && onlyDigits(e.cpf).includes(qDigits));
      if (!hit) return false;
    }
    return true;
  });
}

function assertUnique(input: EmployeeInput, ignoreId?: string) {
  const others = db.employees.all().filter((e) => e.id !== ignoreId);
  if (others.some((e) => onlyDigits(e.cpf) === onlyDigits(input.cpf)))
    throw new ApiError('Já existe um funcionário com este CPF.', 409, 'cpf');
  if (others.some((e) => e.email.toLowerCase() === input.email.toLowerCase()))
    throw new ApiError('Este e-mail já está em uso por outro funcionário.', 409, 'email');
}

export const employeeService = {
  /** TODO(API): GET /employees?search=&departmentId=&status=&page=&pageSize= */
  list(filters: EmployeeFilters, page = 1, pageSize = 10): Promise<Paginated<EmployeeView>> {
    return simulate(() => {
      const sorted = [...applyFilters(db.employees.all(), filters)].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      const result = paginate(sorted, page, pageSize);
      return { ...result, items: result.items.map(toView) };
    });
  },

  /** TODO(API): GET /employees?all=true — lista enxuta para selects */
  listAll(): Promise<EmployeeView[]> {
    return simulate(() =>
      [...db.employees.all()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(toView),
    );
  },

  /** TODO(API): GET /employees/:id */
  getById(id: string): Promise<EmployeeView> {
    return simulate(() => {
      const e = db.employees.get(id);
      if (!e) throw new ApiError('Funcionário não encontrado.', 404);
      return toView(e);
    });
  },

  /** TODO(API): GET /technicians — funcionários com conta de perfil Técnico */
  technicians(): Promise<EmployeeView[]> {
    return simulate(() => {
      const ids = technicianIds();
      return db.employees.all().filter((e) => ids.includes(e.id)).map(toView);
    });
  },

  /** TODO(API): POST /employees */
  create(input: EmployeeInput): Promise<EmployeeView> {
    return simulate(() => {
      const errors = validateEmployee(input);
      if (hasErrors(errors)) throw new ApiError(Object.values(errors)[0]!, 422);
      assertUnique(input);
      const employee: Employee = { ...input, id: `emp-${Date.now().toString(36)}` };
      db.employees.insert(employee);
      return toView(employee);
    });
  },

  /** TODO(API): PUT /employees/:id */
  update(id: string, input: EmployeeInput): Promise<EmployeeView> {
    return simulate(() => {
      const errors = validateEmployee(input);
      if (hasErrors(errors)) throw new ApiError(Object.values(errors)[0]!, 422);
      assertUnique(input, id);
      const updated = db.employees.update(id, input);
      if (!updated) throw new ApiError('Funcionário não encontrado.', 404);
      return toView(updated);
    });
  },

  /** TODO(API): DELETE /employees/:id */
  remove(id: string): Promise<void> {
    return simulate(() => {
      if (db.users.all().some((u) => u.employeeId === id))
        throw new ApiError('Este colaborador tem uma conta de acesso. Exclua ou bloqueie a conta em Usuários antes.', 409);
      if (db.departments.all().some((d) => d.managerId === id))
        throw new ApiError('Este colaborador é responsável por um departamento. Troque o responsável antes de excluir.', 409);
      db.employees.remove(id);
    });
  },
};
