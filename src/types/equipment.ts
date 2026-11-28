export type EquipmentCategory = 'computador' | 'notebook' | 'impressora' | 'monitor' | 'roteador' | 'periferico' | 'telefone';

export type EquipmentCondition = 'novo' | 'bom' | 'regular' | 'ruim' | 'manutencao';

export interface Equipment {
  id: string;
  name: string;
  assetTag: string; // número de patrimônio
  category: EquipmentCategory;
  brand: string;
  model: string;
  responsibleId?: string; // funcionário responsável
  departmentId: string;
  condition: EquipmentCondition;
  acquiredAt: string;
  notes?: string;
}

export type EquipmentInput = Omit<Equipment, 'id'>;

export interface EquipmentFilters {
  search?: string;
  category?: EquipmentCategory;
  condition?: EquipmentCondition;
  departmentId?: string;
}

export interface EquipmentView extends Equipment {
  department?: { id: string; name: string; code: string };
  responsible?: { id: string; name: string; role: string; avatarUrl?: string };
}
