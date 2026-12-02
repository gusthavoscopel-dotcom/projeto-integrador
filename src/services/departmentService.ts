import type { DepartmentInput, DepartmentWithStats, EmployeeView } from '@/types';
import { http } from './api';
import { invalidate } from './storage';

export const departmentService = {
  list: () => http<DepartmentWithStats[]>('/departments'),
  members: (id: string) => http<EmployeeView[]>(`/departments/${id}/employees`),
  async create(input: DepartmentInput) {
    const r = await http<DepartmentWithStats>('/departments', { method: 'POST', json: input });
    invalidate('departments');
    return r;
  },
  async update(id: string, input: DepartmentInput) {
    const r = await http<DepartmentWithStats>(`/departments/${id}`, { method: 'PUT', json: input });
    invalidate('departments');
    return r;
  },
  async remove(id: string) {
    await http(`/departments/${id}`, { method: 'DELETE' });
    invalidate('departments');
  },
};
