/**
 * Autenticação SIMULADA. Não há verificação real de credenciais.
 *
 * INTEGRAÇÃO: substituir `login` por POST /auth/login, guardar o token
 * retornado (ver authHeader em api.ts) e `getSession` por GET /auth/me.
 */
import type { SessionUser, UserAccount, UserRole } from '@/types';
import { mockUsers } from '@/data/mockUsers';
import { db } from './db';
import { ApiError, simulate } from './api';
import { readValue, writeValue } from './storage';

const SESSION_KEY = 'session';

const ROLE_TITLE: Record<UserRole, string> = { admin: 'Administrador', tecnico: 'Técnico de TI', funcionario: 'Funcionário' };

function toSession(a: UserAccount): SessionUser {
  const e = db.employees.get(a.employeeId);
  return { id: a.id, employeeId: a.employeeId, name: e?.name ?? a.email, email: a.email, role: a.role, title: e?.role ?? ROLE_TITLE[a.role] };
}

export const authService = {
  /** Sessão salva no navegador (síncrono para evitar "piscar" a tela de login). */
  getSession(): SessionUser | null {
    return readValue<SessionUser | null>(SESSION_KEY, () => null);
  },

  /** TODO(API): POST /auth/login { email, password } */
  login(email: string, password: string): Promise<SessionUser> {
    return simulate(() => {
      const account = db.users.all().find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
      if (!account || account.password !== password) throw new ApiError('E-mail ou senha incorretos.', 401);
      if (!account.active) throw new ApiError('Esta conta está bloqueada. Procure o administrador do sistema.', 403);
      db.users.update(account.id, { lastLoginAt: new Date().toISOString() });
      const user = toSession(account);
      writeValue(SESSION_KEY, user);
      return user;
    });
  },

  /** Troca instantânea de perfil — recurso exclusivo da demonstração. */
  switchRole(role: UserRole): SessionUser {
    const user = mockUsers[role];
    writeValue(SESSION_KEY, user);
    return user;
  },

  /** TODO(API): POST /auth/logout */
  logout(): Promise<void> {
    return simulate(() => writeValue(SESSION_KEY, null));
  },
};
