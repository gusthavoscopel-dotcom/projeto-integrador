/**
 * "Banco" de demonstração: coleções mockadas persistidas no navegador.
 * Usado apenas pelos serviços — as telas nunca importam este arquivo.
 */
import type { AppNotification, Category, Department, Employee, Equipment, Ticket, UserAccount } from '@/types';
import { mockCategories } from '@/data/mockCategories';
import { buildMockAccounts } from '@/data/mockAccounts';
import { buildMockEmployees } from '@/data/mockEmployees';
import { mockDepartments } from '@/data/mockDepartments';
import { buildMockEquipment } from '@/data/mockEquipment';
import { buildMockTickets } from '@/data/mockTickets';
import { buildMockNotifications } from '@/data/mockUsers';
import { createCollection } from './storage';

export const db = {
  employees: createCollection<Employee>('employees', buildMockEmployees),
  departments: createCollection<Department>('departments', () => structuredClone(mockDepartments)),
  equipment: createCollection<Equipment>('equipment', buildMockEquipment),
  tickets: createCollection<Ticket>('tickets', () => buildMockTickets(buildMockEmployees(), buildMockEquipment())),
  notifications: createCollection<AppNotification>('notifications', () => buildMockNotifications()),
  categories: createCollection<Category>('categories', () => structuredClone(mockCategories)),
  users: createCollection<UserAccount>('users', buildMockAccounts),
};

export function resetDatabase() {
  Object.values(db).forEach((c) => c.reset());
}

/** Funcionários que têm conta ativa com perfil Técnico. */
export function technicianIds(): string[] {
  return db.users
    .all()
    .filter((u) => u.role === 'tecnico' && u.active)
    .map((u) => u.employeeId);
}
