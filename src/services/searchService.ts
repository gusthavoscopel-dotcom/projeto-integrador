import type { SessionUser } from '@/types';
import { normalize } from '@/utils/format';
import { simulate } from './api';
import { db } from './db';

export interface SearchResult {
  id: string;
  group: 'Chamados' | 'Funcionários' | 'Equipamentos' | 'Departamentos';
  title: string;
  subtitle: string;
  meta?: string;
  href: string;
}

export const searchService = {
  /** TODO(API): GET /search?q= — busca global do header */
  search(query: string, user: SessionUser, can: (p: string) => boolean): Promise<SearchResult[]> {
    return simulate(() => {
      const q = normalize(query.trim());
      if (q.length < 2) return [];
      const results: SearchResult[] = [];

      const tickets = db.tickets
        .all()
        .filter((t) => can('tickets.view_all') || t.requesterId === user.employeeId)
        .filter((t) => normalize(`${t.number} ${t.title} ${db.employees.get(t.requesterId)?.name ?? ''}`).includes(q))
        .slice(0, 5);
      tickets.forEach((t) =>
        results.push({
          id: t.id,
          group: 'Chamados',
          title: t.title,
          meta: t.number,
          subtitle: db.employees.get(t.requesterId)?.name ?? '',
          href: `/chamados/${t.id}`,
        }),
      );

      if (can('employees.manage')) {
        db.employees
          .all()
          .filter((e) => normalize(`${e.name} ${e.email} ${e.role}`).includes(q))
          .slice(0, 4)
          .forEach((e) =>
            results.push({
              id: e.id,
              group: 'Funcionários',
              title: e.name,
              subtitle: `${e.role}, ${db.departments.get(e.departmentId)?.name ?? ''}`,
              href: `/funcionarios?ver=${e.id}`,
            }),
          );
      }

      if (can('equipment.view')) {
        db.equipment
          .all()
          .filter((e) => normalize(`${e.name} ${e.assetTag} ${e.brand} ${e.model}`).includes(q))
          .slice(0, 4)
          .forEach((e) =>
            results.push({
              id: e.id,
              group: 'Equipamentos',
              title: e.name,
              meta: e.assetTag,
              subtitle: `${e.brand} ${e.model}`,
              href: `/equipamentos?busca=${encodeURIComponent(e.assetTag)}`,
            }),
          );
      }

      if (can('departments.manage')) {
        db.departments
          .all()
          .filter((d) => normalize(`${d.name} ${d.code}`).includes(q))
          .slice(0, 3)
          .forEach((d) =>
            results.push({ id: d.id, group: 'Departamentos', title: d.name, subtitle: d.location, href: `/departamentos?ver=${d.id}` }),
          );
      }
      return results;
    });
  },
};
