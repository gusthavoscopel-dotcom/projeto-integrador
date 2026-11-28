import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Permission, RolePermissions, SessionUser, UserRole } from '@/types';
import { authService } from '@/services/authService';
import { settingsService } from '@/services/settingsService';

interface AuthContextValue {
  user: SessionUser | null;
  permissions: RolePermissions;
  can: (permission: Permission | string) => boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  loginAs: (role: UserRole) => SessionUser;
  switchRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  setPermissions: (p: RolePermissions) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(() => authService.getSession());
  const [permissions, setPermissions] = useState<RolePermissions>(() => settingsService.getPermissions());

  const can = useCallback(
    (p: Permission | string) => !!user && permissions[user.role].includes(p as Permission),
    [user, permissions],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      can,
      login: async (email, password) => {
        const u = await authService.login(email, password);
        setUser(u);
        return u;
      },
      loginAs: (role) => {
        const u = authService.switchRole(role);
        setUser(u);
        return u;
      },
      switchRole: (role) => setUser(authService.switchRole(role)),
      logout: async () => {
        await authService.logout();
        setUser(null);
      },
      setPermissions,
    }),
    [user, permissions, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

/** Atalho para telas que só existem com usuário logado. */
export function useUser(): SessionUser {
  const { user } = useAuth();
  if (!user) throw new Error('Usuário não autenticado');
  return user;
}
