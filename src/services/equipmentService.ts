import type { EquipmentFilters, EquipmentInput, EquipmentView, Paginated } from '@/types';
import { http, qs } from './api';
import { invalidate } from './storage';

export const equipmentService = {
  list: (f: EquipmentFilters, page = 1, pageSize = 10) =>
    http<Paginated<EquipmentView>>(`/equipment${qs({ ...f, page, pageSize })}`),
  listAll: (f: EquipmentFilters = {}) => http<EquipmentView[]>(`/equipment${qs({ ...f, all: 1 })}`),
  summary: () => http<{ total: number; inUse: number; maintenance: number; attention: number }>('/equipment/summary'),
  nextAssetTag: async () => (await http<{ assetTag: string }>('/equipment/next-tag')).assetTag,
  async create(input: EquipmentInput) {
    const r = await http<EquipmentView>('/equipment', { method: 'POST', json: input });
    invalidate('equipment');
    return r;
  },
  async update(id: string, input: EquipmentInput) {
    const r = await http<EquipmentView>(`/equipment/${id}`, { method: 'PUT', json: input });
    invalidate('equipment');
    return r;
  },
  async remove(id: string) {
    await http(`/equipment/${id}`, { method: 'DELETE' });
    invalidate('equipment');
  },
};
