import type { CompanyInfo, Permission, Preferences, RolePermissions, UserRole } from '@/types';
import { defaultCompany, defaultPermissions, defaultPreferences } from '@/data/mockUsers';
import { hasErrors } from '@/utils/validators';
import { isValidCnpj, isValidEmail, isValidPhone } from '@/utils/validators';
import type { FieldErrors } from '@/utils/validators';
import { ApiError, simulate } from './api';
import { readValue, writeValue } from './storage';
import { resetDatabase } from './db';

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

  /** TODO(API): GET /company */
  getCompany(): Promise<CompanyInfo> {
    return simulate(() => readValue('company', () => defaultCompany));
  },
  /** TODO(API): PUT /company */
  saveCompany(c: CompanyInfo): Promise<CompanyInfo> {
    return simulate(() => {
      if (hasErrors(validateCompany(c))) throw new ApiError('Revise os campos destacados.', 422);
      writeValue('company', c);
      return c;
    });
  },

  /** Permissões por perfil (lidas de forma síncrona para montar menus). */
  getPermissions(): RolePermissions {
    return readValue('permissions', () => defaultPermissions);
  },
  /** TODO(API): PUT /roles/:role/permissions */
  savePermissions(p: RolePermissions): Promise<RolePermissions> {
    return simulate(() => {
      if (!p.admin.includes('settings.manage'))
        throw new ApiError('O perfil Administrador precisa manter acesso às configurações.', 422);
      writeValue('permissions', p);
      return p;
    });
  },
  togglePermission(p: RolePermissions, role: UserRole, perm: Permission): RolePermissions {
    const has = p[role].includes(perm);
    return { ...p, [role]: has ? p[role].filter((x) => x !== perm) : [...p[role], perm] };
  },
  resetPermissions(): RolePermissions {
    return structuredClone(defaultPermissions);
  },

  /** Restaura todos os dados fictícios (útil antes de uma apresentação). */
  resetDemoData(): Promise<void> {
    return simulate(() => {
      resetDatabase();
      writeValue('permissions', defaultPermissions);
      writeValue('company', defaultCompany);
    });
  },
};
