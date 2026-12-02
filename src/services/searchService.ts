import type { SessionUser } from '@/types';
import { http, qs } from './api';

export interface SearchResult {
  id: string;
  group: 'Chamados' | 'Funcionários' | 'Equipamentos' | 'Departamentos';
  title: string;
  subtitle: string;
  meta?: string;
  href: string;
}

export const searchService = {
  // O servidor já limita os resultados ao que o perfil pode ver.
  search: (query: string, _user?: SessionUser, _can?: (p: string) => boolean) =>
    query.trim().length < 2 ? Promise.resolve([] as SearchResult[]) : http<SearchResult[]>(`/search${qs({ q: query })}`),
};
