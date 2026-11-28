/**
 * Cálculos de indicadores a partir dos chamados.
 * Funções puras: recebem listas e devolvem números — fáceis de testar e,
 * no futuro, substituíveis por endpoints de relatório do back-end.
 */
import type { Category, Department, Employee, Ticket, TicketPriority, TicketStatus } from '@/types';
import { PRIORITY_ORDER, STATUS_FLOW, TICKET_PRIORITY } from './meta';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export type PeriodKey = '7d' | '30d' | '90d' | '6m';

export const PERIODS: { value: PeriodKey; label: string; days: number }[] = [
  { value: '7d', label: '7 dias', days: 7 },
  { value: '30d', label: '30 dias', days: 30 },
  { value: '90d', label: '90 dias', days: 90 },
  { value: '6m', label: '6 meses', days: 182 },
];

export const isActive = (s: TicketStatus) => s === 'aberto' || s === 'em_atendimento' || s === 'em_analise';
export const isDone = (s: TicketStatus) => s === 'resolvido' || s === 'encerrado';

export function periodRange(key: PeriodKey, now = new Date()) {
  const days = PERIODS.find((p) => p.value === key)?.days ?? 30;
  const end = new Date(now);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setTime(start.getTime() - (days - 1) * DAY);
  return { start, end, days };
}

export function inRange(tickets: Ticket[], start: Date, end: Date) {
  return tickets.filter((t) => {
    const c = new Date(t.createdAt).getTime();
    return c >= start.getTime() && c <= end.getTime();
  });
}

export function countByStatus(tickets: Ticket[]): Record<TicketStatus, number> {
  const out = Object.fromEntries(STATUS_FLOW.map((s) => [s, 0])) as Record<TicketStatus, number>;
  tickets.forEach((t) => (out[t.status] += 1));
  return out;
}

export function resolutionHours(t: Ticket): number | null {
  if (!t.resolvedAt) return null;
  return (new Date(t.resolvedAt).getTime() - new Date(t.createdAt).getTime()) / HOUR;
}

export function firstResponseHours(t: Ticket): number | null {
  if (!t.firstResponseAt) return null;
  return (new Date(t.firstResponseAt).getTime() - new Date(t.createdAt).getTime()) / HOUR;
}

const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

export const avgResolutionHours = (tickets: Ticket[]) =>
  avg(tickets.map(resolutionHours).filter((v): v is number => v !== null));

export const avgFirstResponseHours = (tickets: Ticket[]) =>
  avg(tickets.map(firstResponseHours).filter((v): v is number => v !== null));

/** Percentual de chamados resolvidos dentro do prazo da prioridade. */
export function slaCompliance(tickets: Ticket[]): number {
  const resolved = tickets.filter((t) => t.resolvedAt);
  if (!resolved.length) return 0;
  const ok = resolved.filter((t) => (resolutionHours(t) ?? Infinity) <= TICKET_PRIORITY[t.priority].slaHours);
  return ok.length / resolved.length;
}

export function resolutionRate(tickets: Ticket[]): number {
  if (!tickets.length) return 0;
  return tickets.filter((t) => isDone(t.status)).length / tickets.length;
}

type Granularity = 'day' | 'week' | 'month';

export function granularityFor(days: number): Granularity {
  if (days <= 31) return 'day';
  if (days <= 100) return 'week';
  return 'month';
}

const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const dayFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

function bucketStart(date: Date, g: Granularity): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  if (g === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // segunda-feira
  if (g === 'month') d.setDate(1);
  return d;
}

function nextBucket(d: Date, g: Granularity): Date {
  const n = new Date(d);
  if (g === 'day') n.setDate(n.getDate() + 1);
  if (g === 'week') n.setDate(n.getDate() + 7);
  if (g === 'month') n.setMonth(n.getMonth() + 1);
  return n;
}

function bucketLabel(d: Date, g: Granularity): string {
  if (g === 'month') return monthFmt.format(d).replace('.', '');
  return dayFmt.format(d);
}

export interface PeriodPoint {
  key: string;
  label: string;
  abertos: number;
  resolvidos: number;
  tempoMedio: number; // horas
}

/** Chamados abertos e resolvidos por dia/semana/mês dentro do intervalo. */
export function ticketsByPeriod(tickets: Ticket[], start: Date, end: Date): PeriodPoint[] {
  const days = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  const g = granularityFor(days);
  const points: PeriodPoint[] = [];
  const index = new Map<string, PeriodPoint & { _res: number[] }>();
  for (let d = bucketStart(start, g); d <= end; d = nextBucket(d, g)) {
    const p = { key: d.toISOString(), label: bucketLabel(d, g), abertos: 0, resolvidos: 0, tempoMedio: 0, _res: [] as number[] };
    index.set(p.key, p);
    points.push(p);
  }
  for (const t of tickets) {
    const created = new Date(t.createdAt);
    if (created >= start && created <= end) {
      const p = index.get(bucketStart(created, g).toISOString());
      if (p) p.abertos += 1;
    }
    if (t.resolvedAt) {
      const resolved = new Date(t.resolvedAt);
      if (resolved >= start && resolved <= end) {
        const p = index.get(bucketStart(resolved, g).toISOString()) as (PeriodPoint & { _res: number[] }) | undefined;
        if (p) {
          p.resolvidos += 1;
          p._res.push(resolutionHours(t) ?? 0);
        }
      }
    }
  }
  return points.map((p) => {
    const { _res, ...rest } = p as PeriodPoint & { _res: number[] };
    return { ...rest, tempoMedio: Number(avg(_res).toFixed(1)) };
  });
}

export interface Slice<K extends string = string> {
  key: K;
  label: string;
  value: number;
}

export function byCategory(tickets: Ticket[], categories: Category[]): Slice[] {
  return categories
    .map((c) => ({ key: c.id, label: c.name, value: tickets.filter((t) => t.category === c.id).length }))
    .filter((s, i) => s.value > 0 || categories[i].active)
    .sort((a, b) => b.value - a.value);
}

export function byPriority(tickets: Ticket[]): Slice<TicketPriority>[] {
  return PRIORITY_ORDER.map((key) => ({
    key,
    label: TICKET_PRIORITY[key].label,
    value: tickets.filter((t) => t.priority === key).length,
  }));
}

export function byDepartment(tickets: Ticket[], departments: Department[]): (Slice & { code: string })[] {
  return departments
    .map((d) => ({ key: d.id, label: d.name, code: d.code, value: tickets.filter((t) => t.departmentId === d.id).length }))
    .sort((a, b) => b.value - a.value);
}

export interface TechnicianStats {
  id: string;
  name: string;
  role: string;
  assigned: number;
  active: number;
  resolved: number;
  avgResolution: number;
  avgFirstResponse: number;
  sla: number;
}

export function technicianPerformance(tickets: Ticket[], technicians: Employee[]): TechnicianStats[] {
  return technicians
    .map((tech) => {
      const mine = tickets.filter((t) => t.technicianId === tech.id);
      return {
        id: tech.id,
        name: tech.name,
        role: tech.role,
        assigned: mine.length,
        active: mine.filter((t) => isActive(t.status)).length,
        resolved: mine.filter((t) => isDone(t.status)).length,
        avgResolution: avgResolutionHours(mine),
        avgFirstResponse: avgFirstResponseHours(mine),
        sla: slaCompliance(mine),
      };
    })
    .sort((a, b) => b.resolved - a.resolved);
}

/** Variação percentual entre dois valores (ex.: período atual x anterior). */
export function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return (current - previous) / previous;
}
