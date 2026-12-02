import type { EmployeeFilters, EmployeeInput, EmployeeView, Paginated } from '@/types';
import { http, qs } from './api';
import { invalidate } from './storage';

export const employeeService = {
  list: (f: EmployeeFilters, page = 1, pageSize = 10) =>
    http<Paginated<EmployeeView>>(`/employees${qs({ ...f, page, pageSize })}`),
  listAll: () => http<EmployeeView[]>('/employees?all=1'),
  getById: (id: string) => http<EmployeeView>(`/employees/${id}`),
  technicians: () => http<EmployeeView[]>('/technicians'),
  async create(input: EmployeeInput) {
    const r = await http<EmployeeView>('/employees', { method: 'POST', json: input });
    invalidate('employees');
    return r;
  },
  async update(id: string, input: EmployeeInput) {
    const r = await http<EmployeeView>(`/employees/${id}`, { method: 'PUT', json: input });
    invalidate('employees');
    return r;
  },
  async remove(id: string) {
    await http(`/employees/${id}`, { method: 'DELETE' });
    invalidate('employees');
  },
};
