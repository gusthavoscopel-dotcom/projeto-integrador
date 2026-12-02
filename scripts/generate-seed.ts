/**
 * Gera database/seed.sql a partir dos mesmos dados fictícios usados no front-end.
 * Uso: npx vite-node scripts/generate-seed.ts
 * As senhas recebem hash PBKDF2-SHA256 no mesmo formato que o back-end verifica.
 */
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { buildMockEmployees } from '../src/data/mockEmployees';
import { mockDepartments } from '../src/data/mockDepartments';
import { buildMockEquipment } from '../src/data/mockEquipment';
import { buildMockTickets } from '../src/data/mockTickets';
import { buildMockAccounts } from '../src/data/mockAccounts';
import { mockCategories } from '../src/data/mockCategories';
import { buildMockNotifications, defaultCompany, defaultPermissions } from '../src/data/mockUsers';

const q = (v: unknown): string => {
  if (v === undefined || v === null) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'string')) return `array[${v.map(q).join(',')}]::text[]`;
  if (typeof v === 'object') return `${q(JSON.stringify(v))}::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
const insert = (table: string, rows: Record<string, unknown>[]) =>
  rows.length
    ? `insert into ${table} (${Object.keys(rows[0]).join(', ')}) values\n${rows.map((r) => `  (${Object.values(r).map(q).join(', ')})`).join(',\n')};\n`
    : '';
const hash = (pw: string) => {
  const salt = randomBytes(16).toString('hex');
  return `pbkdf2_sha256$210000$${salt}$${pbkdf2Sync(pw, salt, 210000, 32, 'sha256').toString('hex')}`;
};

const employees = buildMockEmployees();
const equipment = buildMockEquipment();
const tickets = buildMockTickets(employees, equipment);

let sql = `-- Dados fictícios de demonstração (gerado por scripts/generate-seed.ts)\nbegin;\n`;
sql += `truncate ticket_events, tickets, notifications, equipment, users, categories, settings cascade;\nupdate departments set manager_id = null;\ndelete from employees;\ndelete from departments;\n`;
sql += insert('departments', mockDepartments.map((d) => ({ id: d.id, name: d.name, code: d.code, description: d.description, manager_id: null, location: d.location, icon: d.icon, created_at: d.createdAt })));
sql += insert('employees', employees.map((e) => ({ id: e.id, name: e.name, cpf: e.cpf, email: e.email, phone: e.phone, department_id: e.departmentId, role: e.role, admission_date: e.admissionDate, status: e.status })));
sql += mockDepartments.map((d) => `update departments set manager_id = ${q(d.managerId)} where id = ${q(d.id)};`).join('\n') + '\n';
sql += insert('users', buildMockAccounts().map((u) => ({ id: u.id, employee_id: u.employeeId, email: u.email, role: u.role, active: u.active, password_hash: hash(u.password), last_login_at: u.lastLoginAt, created_at: u.createdAt })));
sql += insert('categories', mockCategories.map((c) => ({ ...c })));
sql += insert('equipment', equipment.map((e) => ({ id: e.id, name: e.name, asset_tag: e.assetTag, category: e.category, brand: e.brand, model: e.model, responsible_id: e.responsibleId, department_id: e.departmentId, condition: e.condition, acquired_at: e.acquiredAt, notes: e.notes })));
sql += insert('tickets', tickets.map((t) => ({ id: t.id, number: t.number, title: t.title, description: t.description, requester_id: t.requesterId, department_id: t.departmentId, equipment_id: t.equipmentId, category: t.category, priority: t.priority, status: t.status, technician_id: t.technicianId, created_at: t.createdAt, updated_at: t.updatedAt, first_response_at: t.firstResponseAt, resolved_at: t.resolvedAt, closed_at: t.closedAt, diagnosis: t.diagnosis, solution: t.solution, attachments: t.attachments })));
sql += insert('ticket_events', tickets.flatMap((t) => t.timeline.map((e) => ({ id: e.id, ticket_id: t.id, type: e.type, author_id: e.authorId, created_at: e.createdAt, message: e.message, from_value: e.from, to_value: e.to }))));
sql += insert('notifications', buildMockNotifications().map((n) => ({ id: n.id, title: n.title, description: n.description, created_at: n.createdAt, read: n.read, link: n.link, kind: n.kind, audience: n.audience, employee_id: n.employeeId })));
sql += insert('settings', [{ key: 'company', value: defaultCompany }, { key: 'permissions', value: defaultPermissions }]);
sql += 'commit;\n';
writeFileSync(new URL('../database/seed.sql', import.meta.url), sql);
console.log(`seed.sql: ${employees.length} funcionários, ${tickets.length} chamados`);
