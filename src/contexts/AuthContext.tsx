import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Permission, RolePermissions, UserRole } from '@/types';
import { authService, type Session } from '@/services/authService';
import { settingsService } from '@/services/settingsService';
import { setUnauthorizedHandler } from '@/services/api';
import { defaultPermissions } from '@/data/mockUsers';

interface AuthContextValue {
  user: Session | null;
  /** Matriz de permissões por perfil (tela de Configurações). */
  permissions: RolePermissions;
  can: (permission: Permission | string) => boolean;
  login: (email: string, password: string) => Promise<Session>;
  loginAs: (role: UserRole) => Promise<Session>;
  switchRole: (role: UserRole) => Promise<Session>;
  logout: () => Promise<void>;
  setPermissions: (p: RolePermissions) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Session | null>(() => authService.getSession());
  const [permissions, setMatrix] = useState<RolePermissions>(defaultPermissions);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void logout());
  }, [logout]);

  // Revalida a sessão no servidor e carrega a matriz de permissões
  useEffect(() => {
    if (!user) return;
    authService.me().then(setUser).catch(() => undefined);
    settingsService.getPermissions().then(setMatrix).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const can = useCallback((p: Permission | string) => !!user?.permissions.includes(p), [user]);

  const value = useMemo<AuthContextValue>(() => {
    const enter = async (p: Promise<Session>) => {
      const u = await p;
      setUser(u);
      return u;
    };
    return {
      user,
      permissions,
      can,
      login: (email, password) => enter(authService.login(email, password)),
      loginAs: (role) => enter(authService.switchRole(role)),
      switchRole: (role) => enter(authService.switchRole(role)),
      logout,
      setPermissions: (p) => {
        setMatrix(p);
        authService.me().then(setUser).catch(() => undefined);
      },
    };
  }, [user, permissions, can, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

export function useUser(): Session {
  const { user } = useAuth();
  if (!user) throw new Error('Usuário não autenticado');
  return user;
}
