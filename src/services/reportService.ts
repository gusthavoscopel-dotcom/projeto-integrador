import type { Category, Department, EmployeeView, TicketEvent, TicketView } from '@/types';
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
import { http } from './api';

const DAY = 86_400_000;

export type ActivityItem = TicketEvent & { ticketId: string; ticketNumber: string; ticketTitle: string; authorName: string };

// shortcut: os indicadores são calculados no navegador a partir da lista de chamados
// (utils/metrics). Serve bem para centenas de chamados; acima de alguns milhares,
// mova os cálculos para endpoints de relatório em SQL.
async function load() {
  const [tickets, employees, departments, categories, technicians] = await Promise.all([
    http<TicketView[]>('/tickets?all=1'),
    http<EmployeeView[]>('/employees?all=1'),
    http<Department[]>('/departments'),
    http<Category[]>('/categories'),
    http<EmployeeView[]>('/technicians'),
  ]);
  return { tickets, employees, departments, categories, technicians };
}

export const reportService = {
  async dashboard() {
    const [{ tickets, employees, departments }, activity] = await Promise.all([load(), http<ActivityItem[]>('/tickets/activity?limit=8')]);
    {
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
        byDepartment: byDepartment(inRange(tickets, start, end), departments),
        latest, // a lista da API já traz solicitante e departamento
        activity,
      };
    }
  },

  async reports(period: PeriodKey, departmentId?: string) {
    const { tickets, departments, categories, technicians } = await load();
    {
      const all = tickets.filter((t) => !departmentId || t.departmentId === departmentId);
      const { start, end, days } = periodRange(period);
      const current = inRange(all, start, end);
      const prevStart = new Date(start.getTime() - days * DAY);
      const previous = inRange(all, prevStart, new Date(start.getTime() - 1));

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
        byCategory: byCategory(current, categories),
        byPriority: byPriority(current),
        byDepartment: byDepartment(current, departments),
        technicians: technicianPerformance(current, technicians),
      };
    }
  },
};

export type DashboardData = Awaited<ReturnType<typeof reportService.dashboard>>;
export type ReportsData = Awaited<ReturnType<typeof reportService.reports>>;
