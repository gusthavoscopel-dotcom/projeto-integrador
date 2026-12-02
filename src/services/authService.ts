import type { SessionUser, UserRole } from '@/types';
import { DEMO_PASSWORD, mockUsers } from '@/data/mockUsers';
import { http, TOKEN_KEY } from './api';
import { readValue, writeValue } from './storage';

const SESSION_KEY = 'session';
export type Session = SessionUser & { permissions: string[] };

function save(token: string | null, user: Session | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* sem armazenamento */
  }
  writeValue(SESSION_KEY, user);
}

export const authService = {
  /** Sessão salva no navegador (síncrono para não "piscar" a tela de login). */
  getSession(): Session | null {
    let hasToken = false;
    try {
      hasToken = !!localStorage.getItem(TOKEN_KEY);
    } catch {
      /* sem armazenamento */
    }
    return hasToken ? readValue<Session | null>(SESSION_KEY, () => null) : null;
  },

  async login(email: string, password: string): Promise<Session> {
    const { token, user } = await http<{ token: string; user: Session }>('/auth/login', { method: 'POST', json: { email, password } });
    save(token, user);
    return user;
  },

  /** Revalida a sessão no servidor (permissões podem ter mudado). */
  async me(): Promise<Session> {
    const { user } = await http<{ user: Session }>('/auth/me');
    writeValue(SESSION_KEY, user);
    return user;
  },

  /** Recurso da demonstração: entra com a conta de exemplo do perfil escolhido. */
  switchRole(role: UserRole): Promise<Session> {
    return authService.login(mockUsers[role].email, DEMO_PASSWORD);
  },

  changePassword(current: string, next: string): Promise<void> {
    return http('/auth/password', { method: 'PUT', json: { current, next } });
  },

  async logout(): Promise<void> {
    save(null, null);
  },
};
