import type { UserAccount, UserRole } from '@/types';
import { buildMockEmployees } from './mockEmployees';
import { DEMO_PASSWORD } from './mockUsers';

// [funcionário, perfil, ativo]
const rows: [string, UserRole, boolean][] = [
  ['emp-01', 'admin', true],
  ['emp-02', 'tecnico', true],
  ['emp-03', 'tecnico', true],
  ['emp-04', 'tecnico', true],
  ['emp-05', 'tecnico', true],
  ['emp-06', 'funcionario', true],
  ['emp-07', 'funcionario', true],
  ['emp-08', 'funcionario', true],
  ['emp-12', 'funcionario', true],
  ['emp-13', 'funcionario', true],
  ['emp-16', 'funcionario', true],
  ['emp-17', 'funcionario', true],
  ['emp-22', 'admin', true],
  ['emp-24', 'funcionario', true],
  ['emp-26', 'funcionario', true],
  ['emp-27', 'funcionario', true],
  ['emp-09', 'funcionario', false],
];

/** Contas de acesso. Todas usam a senha de demonstração. */
export function buildMockAccounts(): UserAccount[] {
  const employees = buildMockEmployees();
  return rows.map(([employeeId, role, active], i) => {
    const e = employees.find((x) => x.id === employeeId)!;
    return {
      id: `usr-${String(i + 1).padStart(2, '0')}`,
      employeeId,
      email: e.email,
      role,
      active,
      password: DEMO_PASSWORD,
      createdAt: new Date(Date.UTC(2025, 0, 6 + i)).toISOString(),
      lastLoginAt: active ? new Date(Date.now() - (i + 1) * 5 * 3_600_000).toISOString() : undefined,
    };
  });
}
