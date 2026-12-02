import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { Category } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { categoryService } from '@/services/categoryService';
import { useAuth } from './AuthContext';

interface CategoriesValue {
  /** Todas as categorias (inclusive desativadas, para exibir chamados antigos). */
  all: Category[];
  /** Somente as ativas — usadas ao abrir chamado e nos filtros. */
  active: Category[];
  get: (id: string) => Category | undefined;
  label: (id: string) => string;
}

const Ctx = createContext<CategoriesValue | null>(null);

/** Carrega as categorias uma vez e as compartilha com toda a aplicação. */
export function CategoriesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { data } = useAsync(() => categoryService.list(), [user?.id], { watch: ['categories'], enabled: !!user });
  const value = useMemo<CategoriesValue>(() => {
    const all = data ?? [];
    const map = new Map(all.map((c) => [c.id, c]));
    return {
      all,
      active: all.filter((c) => c.active),
      get: (id) => map.get(id),
      label: (id) => map.get(id)?.name ?? id,
    };
  }, [data]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCategories() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCategories precisa estar dentro de <CategoriesProvider>');
  return ctx;
}
