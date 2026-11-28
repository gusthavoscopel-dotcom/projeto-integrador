import type { Equipment, EquipmentFilters, EquipmentInput, EquipmentView, Paginated } from '@/types';
import { normalize } from '@/utils/format';
import { hasErrors } from '@/utils/validators';
import { isActive } from '@/utils/metrics';
import { ApiError, paginate, simulate } from './api';
import { db } from './db';
import { validateEquipment } from './validation';

function toView(e: Equipment): EquipmentView {
  const d = db.departments.get(e.departmentId);
  const r = e.responsibleId ? db.employees.get(e.responsibleId) : undefined;
  return {
    ...e,
    department: d ? { id: d.id, name: d.name, code: d.code } : undefined,
    responsible: r ? { id: r.id, name: r.name, role: r.role, avatarUrl: r.avatarUrl } : undefined,
  };
}

function applyFilters(list: Equipment[], f: EquipmentFilters = {}) {
  const q = f.search ? normalize(f.search.trim()) : '';
  return list.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.condition && e.condition !== f.condition) return false;
    if (f.departmentId && e.departmentId !== f.departmentId) return false;
    if (q) {
      const responsible = e.responsibleId ? db.employees.get(e.responsibleId)?.name ?? '' : '';
      const haystack = normalize(`${e.name} ${e.assetTag} ${e.brand} ${e.model} ${responsible}`);
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export const equipmentService = {
  /** TODO(API): GET /equipment?search=&category=&condition=&page=&pageSize= */
  list(filters: EquipmentFilters, page = 1, pageSize = 10): Promise<Paginated<EquipmentView>> {
    return simulate(() => {
      const sorted = [...applyFilters(db.equipment.all(), filters)].sort((a, b) => a.assetTag.localeCompare(b.assetTag));
      const result = paginate(sorted, page, pageSize);
      return { ...result, items: result.items.map(toView) };
    });
  },

  /** TODO(API): GET /equipment?all=true */
  listAll(filters: EquipmentFilters = {}): Promise<EquipmentView[]> {
    return simulate(() => applyFilters(db.equipment.all(), filters).map(toView));
  },

  /** TODO(API): GET /equipment/summary */
  summary(): Promise<{ total: number; inUse: number; maintenance: number; attention: number }> {
    return simulate(() => {
      const all = db.equipment.all();
      return {
        total: all.length,
        inUse: all.filter((e) => e.responsibleId).length,
        maintenance: all.filter((e) => e.condition === 'manutencao').length,
        attention: all.filter((e) => e.condition === 'ruim' || e.condition === 'regular').length,
      };
    });
  },

  /** TODO(API): GET /equipment/:id/tickets — chamados ligados ao equipamento */
  ticketCount(id: string): Promise<{ total: number; active: number }> {
    return simulate(() => {
      const list = db.tickets.all().filter((t) => t.equipmentId === id);
      return { total: list.length, active: list.filter((t) => isActive(t.status)).length };
    });
  },

  /** Sugere o próximo número de patrimônio livre. */
  nextAssetTag(): string {
    const max = Math.max(0, ...db.equipment.all().map((e) => Number(e.assetTag.replace(/\D/g, '')) || 0));
    return `PAT-${String(max + 1).padStart(5, '0')}`;
  },

  /** TODO(API): POST /equipment */
  create(input: EquipmentInput): Promise<EquipmentView> {
    return simulate(() => {
      if (hasErrors(validateEquipment(input))) throw new ApiError('Revise os campos destacados.', 422);
      if (db.equipment.all().some((e) => e.assetTag === input.assetTag))
        throw new ApiError('Este número de patrimônio já está cadastrado.', 409, 'assetTag');
      const item: Equipment = { ...input, id: `eqp-${Date.now().toString(36)}` };
      db.equipment.insert(item);
      return toView(item);
    });
  },

  /** TODO(API): PUT /equipment/:id */
  update(id: string, input: EquipmentInput): Promise<EquipmentView> {
    return simulate(() => {
      if (hasErrors(validateEquipment(input))) throw new ApiError('Revise os campos destacados.', 422);
      if (db.equipment.all().some((e) => e.id !== id && e.assetTag === input.assetTag))
        throw new ApiError('Este número de patrimônio já está cadastrado.', 409, 'assetTag');
      const updated = db.equipment.update(id, input);
      if (!updated) throw new ApiError('Equipamento não encontrado.', 404);
      return toView(updated);
    });
  },

  /** TODO(API): DELETE /equipment/:id */
  remove(id: string): Promise<void> {
    return simulate(() => {
      const active = db.tickets.all().filter((t) => t.equipmentId === id && isActive(t.status)).length;
      if (active > 0)
        throw new ApiError(`Há ${active} chamado(s) em andamento para este equipamento. Encerre-os antes de excluir.`, 409);
      db.equipment.remove(id);
    });
  },
};
