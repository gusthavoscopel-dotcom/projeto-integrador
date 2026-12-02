import type { CompanyInfo, Permission, Preferences, RolePermissions, UserRole } from '@/types';
import { defaultPermissions, defaultPreferences } from '@/data/mockUsers';
import { isValidCnpj, isValidEmail, isValidPhone } from '@/utils/validators';
import type { FieldErrors } from '@/utils/validators';
import { http } from './api';
import { invalidate, readValue, writeValue } from './storage';

export function validateCompany(c: Partial<CompanyInfo>): FieldErrors<CompanyInfo> {
  const e: FieldErrors<CompanyInfo> = {};
  if (!c.legalName?.trim()) e.legalName = 'Informe a razão social.';
  if (!c.tradeName?.trim()) e.tradeName = 'Informe o nome fantasia.';
  if (!c.cnpj || !isValidCnpj(c.cnpj)) e.cnpj = 'CNPJ inválido.';
  if (!c.email || !isValidEmail(c.email)) e.email = 'E-mail inválido.';
  if (!c.phone || !isValidPhone(c.phone)) e.phone = 'Telefone inválido.';
  if (!c.address?.trim()) e.address = 'Informe o endereço.';
  return e;
}

export const settingsService = {
  /** Preferências do usuário — locais por natureza (tema, densidade). */
  getPreferences(): Preferences {
    return { ...defaultPreferences, ...readValue<Partial<Preferences>>('preferences', () => defaultPreferences) };
  },
  savePreferences(p: Preferences) {
    writeValue('preferences', p);
  },

  getCompany: () => http<CompanyInfo>('/settings/company'),
  saveCompany: (c: CompanyInfo) => http<CompanyInfo>('/settings/company', { method: 'PUT', json: c }),

  getPermissions: () => http<RolePermissions>('/settings/permissions'),
  savePermissions: (p: RolePermissions) => http<RolePermissions>('/settings/permissions', { method: 'PUT', json: p }),
  togglePermission(p: RolePermissions, role: UserRole, perm: Permission): RolePermissions {
    const has = p[role].includes(perm);
    return { ...p, [role]: has ? p[role].filter((x) => x !== perm) : [...p[role], perm] };
  },
  resetPermissions(): RolePermissions {
    return structuredClone(defaultPermissions);
  },

  /** Recarrega os dados fictícios no banco (útil antes de uma apresentação). */
  async resetDemoData(): Promise<void> {
    await http('/settings/reset-demo', { method: 'POST' });
    invalidate('tickets', 'employees', 'departments', 'equipment', 'notifications', 'users', 'categories');
  },
};
