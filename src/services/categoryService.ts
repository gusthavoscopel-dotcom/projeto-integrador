import type { Category, CategoryInput } from '@/types';
import { normalize } from '@/utils/format';
import { ApiError, simulate } from './api';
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

export const categoryService = {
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
