import type { UserAccount, UserAccountInput, UserAccountView, UserRole } from '@/types';
import { http, qs } from './api';
import { invalidate } from './storage';

export interface UserFilters {
  search?: string;
  role?: UserRole;
}

export const userService = {
  list: (f: UserFilters = {}) => http<UserAccountView[]>(`/users${qs({ ...f })}`),
  employeesWithoutAccount: () => http<{ id: string; name: string; email: string }[]>('/users/without-account'),
  async create(input: UserAccountInput) {
    const r = await http<{ user: UserAccountView; temporaryPassword: string }>('/users', { method: 'POST', json: input });
    invalidate('users');
    return r;
  },
  async update(id: string, patch: Partial<Pick<UserAccount, 'role' | 'active' | 'email'>>) {
    const r = await http<UserAccountView>(`/users/${id}`, { method: 'PATCH', json: patch });
    invalidate('users');
    return r;
  },
  async resetPassword(id: string) {
    const r = await http<{ temporaryPassword: string }>(`/users/${id}/reset-password`, { method: 'POST' });
    invalidate('users');
    return r.temporaryPassword;
  },
  async remove(id: string, _actorEmployeeId?: string) {
    await http(`/users/${id}`, { method: 'DELETE' });
    invalidate('users');
  },
};
