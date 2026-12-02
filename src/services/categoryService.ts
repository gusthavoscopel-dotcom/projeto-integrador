import type { Category, CategoryInput } from '@/types';
import { normalize } from '@/utils/format';
import { ApiError, simulate, http } from './api';
import { db } from './db';

export function validateCategory(c: Partial<CategoryInput>) {
  const e: Partial<Record<keyof CategoryInput, string>> = {};
  if (!c.name?.trim()) e.name = 'Informe o nome da categoria.';
  else if (c.name.trim().length < 3) e.name = 'Use pelo menos 3 caracteres.';
  return e;
}

const slug = (name: string) =>
  normalize(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);

const mockCategoryService = {
  /** TODO(API): GET /categories */
  list(): Promise<(Category & { ticketCount: number })[]> {
    return simulate(() =>
      db.categories.all().map((c) => ({ ...c, ticketCount: db.tickets.all().filter((t) => t.category === c.id).length })),
    );
  },

  /** TODO(API): POST /categories */
  create(input: CategoryInput): Promise<Category> {
    return simulate(() => {
      if (validateCategory(input).name) throw new ApiError(validateCategory(input).name!, 422, 'name');
      const id = slug(input.name);
      if (db.categories.all().some((c) => c.id === id || normalize(c.name) === normalize(input.name)))
        throw new ApiError('Já existe uma categoria com este nome.', 409, 'name');
      const cat: Category = { ...input, name: input.name.trim(), id };
      db.categories.insert(cat);
      return cat;
    });
  },

  /** TODO(API): PUT /categories/:id */
  update(id: string, input: CategoryInput): Promise<Category> {
    return simulate(() => {
      if (validateCategory(input).name) throw new ApiError(validateCategory(input).name!, 422, 'name');
      if (db.categories.all().some((c) => c.id !== id && normalize(c.name) === normalize(input.name)))
        throw new ApiError('Já existe uma categoria com este nome.', 409, 'name');
      const updated = db.categories.update(id, { ...input, name: input.name.trim() });
      if (!updated) throw new ApiError('Categoria não encontrada.', 404);
      return updated;
    });
  },

  /** TODO(API): DELETE /categories/:id — só sem chamados; com chamados, desative. */
  remove(id: string): Promise<void> {
    return simulate(() => {
      const count = db.tickets.all().filter((t) => t.category === id).length;
      if (count > 0)
        throw new ApiError(`Há ${count} chamados nesta categoria. Desative-a para que não apareça em novos chamados.`, 409);
      db.categories.remove(id);
    });
  },
};

function sincronizar(c: Category) {
  const atual = db.categories.get(c.id);

  if (!atual) {
    db.categories.insert(c);
    return;
  }

  if (
    atual.name !== c.name ||
    atual.description !== c.description ||
    atual.icon !== c.icon ||
    atual.active !== c.active
  ) {
    db.categories.update(c.id, c);
  }
}

const sqliteCategoryService = {
  async list() {
    const categorias = await http<
      (Category & { ticketCount: number })[]
    >('/categories');

    for (const { ticketCount, ...c } of categorias) {
      sincronizar(c);
    }

    for (const c of db.categories.all()) {
      if (!categorias.some(item => item.id === c.id)) {
        db.categories.remove(c.id);
      }
    }

    return categorias;
  },

  async create(input: CategoryInput) {
    const categoria = await http<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    });

    sincronizar(categoria);
    return categoria;
  },

  async update(id: string, input: CategoryInput) {
    const categoria = await http<Category>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });

    sincronizar(categoria);
    return categoria;
  },

  async remove(id: string) {
    if (db.tickets.all().some(t => t.category === id)) {
      throw new ApiError('Categoria vinculada a chamados.', 409);
    }

    await http<void>(`/categories/${id}`, {
      method: 'DELETE',
    });

    db.categories.remove(id);
  },
};

export const categoryService =
  import.meta.env.DEV && import.meta.env.MODE !== 'test'
    ? sqliteCategoryService
    : mockCategoryService;