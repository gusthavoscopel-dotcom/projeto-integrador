/**
 * Contas de acesso (entidade "Usuários": login, senha e perfil).
 * INTEGRAÇÃO: a senha nunca deve trafegar de volta para o front-end; no back-end
 * ela é guardada com hash (ex.: bcrypt/argon2) e a redefinição gera senha temporária.
 */
import type { UserAccount, UserAccountInput, UserAccountView, UserRole } from '@/types';
import { DEMO_PASSWORD } from '@/data/mockUsers';
import { normalize } from '@/utils/format';
import { isValidEmail } from '@/utils/validators';
import { ApiError, simulate } from './api';
import { db } from './db';

function toView(u: UserAccount): UserAccountView {
  const { password: _p, ...rest } = u;
  const e = db.employees.get(u.employeeId);
  return {
    ...rest,
    employee: e
      ? { id: e.id, name: e.name, role: e.role, avatarUrl: e.avatarUrl, status: e.status, departmentName: db.departments.get(e.departmentId)?.name }
      : undefined,
  };
}

export function validateUser(u: Partial<UserAccountInput>) {
  const e: Partial<Record<keyof UserAccountInput, string>> = {};
  if (!u.employeeId) e.employeeId = 'Selecione o funcionário.';
  if (!u.email || !isValidEmail(u.email)) e.email = 'Informe um e-mail de login válido.';
  if (!u.role) e.role = 'Selecione o perfil de acesso.';
  return e;
}

export interface UserFilters {
  search?: string;
  role?: UserRole;
  active?: boolean;
}

export const userService = {
  /** TODO(API): GET /users?search=&role=&active= */
  list(f: UserFilters = {}): Promise<UserAccountView[]> {
    return simulate(() => {
      const q = normalize(f.search?.trim() ?? '');
      return db.users
        .all()
        .map(toView)
        .filter((u) => (!f.role || u.role === f.role) && (f.active === undefined || u.active === f.active))
        .filter((u) => !q || normalize(`${u.employee?.name ?? ''} ${u.email}`).includes(q))
        .sort((a, b) => (a.employee?.name ?? '').localeCompare(b.employee?.name ?? '', 'pt-BR'));
    });
  },

  /** Funcionários que ainda não têm conta (para o formulário de nova conta). */
  employeesWithoutAccount(): Promise<{ id: string; name: string; email: string }[]> {
    return simulate(() => {
      const withAccount = new Set(db.users.all().map((u) => u.employeeId));
      return db.employees
        .all()
        .filter((e) => !withAccount.has(e.id) && e.status === 'ativo')
        .map((e) => ({ id: e.id, name: e.name, email: e.email }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    });
  },

  /** TODO(API): POST /users — o servidor gera a senha temporária e envia por e-mail */
  create(input: UserAccountInput): Promise<{ user: UserAccountView; temporaryPassword: string }> {
    return simulate(() => {
      const errors = validateUser(input);
      if (Object.values(errors).some(Boolean)) throw new ApiError(Object.values(errors)[0]!, 422);
      if (db.users.all().some((u) => u.employeeId === input.employeeId)) throw new ApiError('Este funcionário já tem uma conta.', 409, 'employeeId');
      if (db.users.all().some((u) => u.email.toLowerCase() === input.email.toLowerCase()))
        throw new ApiError('Este e-mail já é login de outra conta.', 409, 'email');
      const temporaryPassword = DEMO_PASSWORD;
      const user: UserAccount = {
        ...input,
        id: `usr-${Date.now().toString(36)}`,
        password: temporaryPassword,
        mustChangePassword: true,
        createdAt: new Date().toISOString(),
      };
      db.users.insert(user);
      return { user: toView(user), temporaryPassword };
    });
  },

  /** TODO(API): PATCH /users/:id */
  update(id: string, patch: Partial<Pick<UserAccount, 'role' | 'active' | 'email'>>): Promise<UserAccountView> {
    return simulate(() => {
      const current = db.users.get(id);
      if (!current) throw new ApiError('Conta não encontrada.', 404);
      const removingAdmin = current.role === 'admin' && current.active && (patch.role && patch.role !== 'admin' || patch.active === false);
      const admins = db.users.all().filter((u) => u.role === 'admin' && u.active).length;
      if (removingAdmin && admins <= 1) throw new ApiError('O sistema precisa de pelo menos um administrador ativo.', 409);
      if (patch.email && !isValidEmail(patch.email)) throw new ApiError('E-mail de login inválido.', 422, 'email');
      return toView(db.users.update(id, patch)!);
    });
  },

  /** TODO(API): POST /users/:id/reset-password */
  resetPassword(id: string): Promise<string> {
    return simulate(() => {
      if (!db.users.get(id)) throw new ApiError('Conta não encontrada.', 404);
      db.users.update(id, { password: DEMO_PASSWORD, mustChangePassword: true });
      return DEMO_PASSWORD;
    });
  },

  /** TODO(API): DELETE /users/:id */
  remove(id: string, actorEmployeeId: string): Promise<void> {
    return simulate(() => {
      const u = db.users.get(id);
      if (!u) throw new ApiError('Conta não encontrada.', 404);
      if (u.employeeId === actorEmployeeId) throw new ApiError('Você não pode excluir a própria conta.', 409);
      if (u.role === 'admin' && db.users.all().filter((x) => x.role === 'admin' && x.active).length <= 1)
        throw new ApiError('O sistema precisa de pelo menos um administrador ativo.', 409);
      db.users.remove(id);
    });
  },
};
