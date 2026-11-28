export type CategoryIcon =
  | 'cpu'
  | 'app'
  | 'wifi'
  | 'server'
  | 'printer'
  | 'key'
  | 'help'
  | 'phone'
  | 'mail'
  | 'shield'
  | 'database'
  | 'camera';

/** Classificação dos problemas (entidade "Categorias" da documentação). */
export interface Category {
  id: string; // chave estável usada nos chamados, ex.: "hardware"
  name: string;
  description: string;
  icon: CategoryIcon;
  active: boolean;
}

export type CategoryInput = Omit<Category, 'id'>;
