import type { TicketView } from '@/types';
import {
  avgFirstResponseHours,
  avgResolutionHours,
  byCategory,
  byDepartment,
  byPriority,
  countByStatus,
  delta,
  inRange,
  isActive,
  periodRange,
  resolutionRate,
  slaCompliance,
  technicianPerformance,
  ticketsByPeriod,
  type PeriodKey,
} from '@/utils/metrics';
import { simulate } from './api';
import { db, technicianIds } from './db';

const DAY = 86_400_000;

function recentActivity(limit = 8) {
  const events = db.tickets.all().flatMap((t) =>
    t.timeline
      // Mudanças de status registradas junto de outra ação (assumir, resolver) repetiriam a mesma notícia
      .filter((e) => e.type !== 'status_changed' || !t.timeline.some((o) => o !== e && o.type !== 'status_changed' && o.createdAt === e.createdAt))
      .map((e) => ({
      ...e,
      ticketId: t.id,
      ticketNumber: t.number,
      ticketTitle: t.title,
      authorName: db.employees.get(e.authorId)?.name ?? 'Sistema',
    })),
  );
  return events.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export type ActivityItem = ReturnType<typeof recentActivity>[number];

export const reportService = {
  /** TODO(API): GET /dashboard/summary */
  dashboard() {
    return simulate(() => {
      const tickets = db.tickets.all();
      const employees = db.employees.all();
      const now = Date.now();
      const last30 = tickets.filter((t) => now - new Date(t.createdAt).getTime() <= 30 * DAY);
      const prev30 = tickets.filter((t) => {
        const age = now - new Date(t.createdAt).getTime();
        return age > 30 * DAY && age <= 60 * DAY;
      });
      const status = countByStatus(tickets);
      const { start, end } = periodRange('30d');
      const latest = [...tickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);

      return {
        employees: {
          total: employees.length,
          active: employees.filter((e) => e.status === 'ativo').length,
          admittedLast90: employees.filter((e) => now - new Date(e.admissionDate).getTime() <= 90 * DAY).length,
        },
        tickets: {
          total: tickets.length,
          last30: last30.length,
          deltaLast30: delta(last30.length, prev30.length),
          open: status.aberto,
          inService: status.em_atendimento + status.em_analise,
          inAnalysis: status.em_analise,
          resolved: status.resolvido + status.encerrado,
          urgentOpen: tickets.filter((t) => t.priority === 'urgente' && isActive(t.status)).length,
        },
        status,
        performance: {
          avgFirstResponse: avgFirstResponseHours(last30),
          avgFirstResponsePrev: avgFirstResponseHours(prev30),
          avgResolution: avgResolutionHours(last30),
          avgResolutionPrev: avgResolutionHours(prev30),
          sla: slaCompliance(last30),
          slaPrev: slaCompliance(prev30),
          resolutionRate: resolutionRate(last30),
        },
        byPeriod: ticketsByPeriod(tickets, start, end),
        byDepartment: byDepartment(inRange(tickets, start, end), db.departments.all()),
        latest: latest.map((t) => ({
          ...t,
          requester: (() => {
            const e = db.employees.get(t.requesterId);
            return e ? { id: e.id, name: e.name, role: e.role, avatarUrl: e.avatarUrl } : undefined;
          })(),
          department: (() => {
            const d = db.departments.get(t.departmentId);
            return d ? { id: d.id, name: d.name, code: d.code } : undefined;
          })(),
        })) as TicketView[],
        activity: recentActivity(8),
      };
    });
  },

  /** TODO(API): GET /reports?period=30d&departmentId= */
  reports(period: PeriodKey, departmentId?: string) {
    return simulate(() => {
      const all = db.tickets.all().filter((t) => !departmentId || t.departmentId === departmentId);
      const { start, end, days } = periodRange(period);
      const current = inRange(all, start, end);
      const prevStart = new Date(start.getTime() - days * DAY);
      const previous = inRange(all, prevStart, new Date(start.getTime() - 1));
      const ids = technicianIds();
      const technicians = db.employees.all().filter((e) => ids.includes(e.id));

      return {
        range: { start: start.toISOString(), end: end.toISOString(), days },
        totals: {
          tickets: current.length,
          ticketsDelta: delta(current.length, previous.length),
          resolved: current.filter((t) => t.resolvedAt).length,
          avgResolution: avgResolutionHours(current),
          avgResolutionPrev: avgResolutionHours(previous),
          avgFirstResponse: avgFirstResponseHours(current),
          sla: slaCompliance(current),
          slaPrev: slaCompliance(previous),
        },
        byPeriod: ticketsByPeriod(all, start, end),
        byCategory: byCategory(current, db.categories.all()),
        byPriority: byPriority(current),
        byDepartment: byDepartment(current, db.departments.all()),
        technicians: technicianPerformance(current, technicians),
      };
    });
  },
};

export type DashboardData = Awaited<ReturnType<typeof reportService.dashboard>>;
export type ReportsData = Awaited<ReturnType<typeof reportService.reports>>;
