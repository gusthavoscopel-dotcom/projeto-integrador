import type { Category, CategoryInput } from '@/types';
import { http } from './api';
import { invalidate } from './storage';

export function validateCategory(c: Partial<CategoryInput>) {
  const e: Partial<Record<keyof CategoryInput, string>> = {};
  if (!c.name?.trim()) e.name = 'Informe o nome da categoria.';
  else if (c.name.trim().length < 3) e.name = 'Use pelo menos 3 caracteres.';
  return e;
}

export const categoryService = {
  list: () => http<(Category & { ticketCount: number })[]>('/categories'),
  async create(input: CategoryInput) {
    const r = await http<Category>('/categories', { method: 'POST', json: input });
    invalidate('categories');
    return r;
  },
  async update(id: string, input: CategoryInput) {
    const r = await http<Category>(`/categories/${id}`, { method: 'PUT', json: input });
    invalidate('categories');
    return r;
  },
  async remove(id: string) {
    await http(`/categories/${id}`, { method: 'DELETE' });
    invalidate('categories');
  },
};
