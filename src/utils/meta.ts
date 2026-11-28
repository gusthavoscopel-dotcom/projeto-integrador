import type { TicketPriority, TicketStatus } from '@/types/ticket';
import type { EquipmentCategory, EquipmentCondition } from '@/types/equipment';
import type { UserRole } from '@/types/user';

/** Tons visuais aceitos pelo componente <Badge>. */
export type Tone = 'neutral' | 'blue' | 'amber' | 'violet' | 'green' | 'slate' | 'red' | 'orange' | 'sky';

interface Meta {
  label: string;
  tone: Tone;
}

export const TICKET_STATUS: Record<TicketStatus, Meta & { description: string }> = {
  aberto: { label: 'Aberto', tone: 'blue', description: 'Aguardando um técnico' },
  em_atendimento: { label: 'Em atendimento', tone: 'amber', description: 'Técnico trabalhando no chamado' },
  em_analise: { label: 'Analisando', tone: 'violet', description: 'Problema em investigação' },
  resolvido: { label: 'Resolvido', tone: 'green', description: 'Solução aplicada, aguardando encerramento' },
  encerrado: { label: 'Encerrado', tone: 'slate', description: 'Atendimento finalizado' },
};

/** Ordem do ciclo de vida — usada no fluxo visual e nos filtros. */
export const STATUS_FLOW: TicketStatus[] = ['aberto', 'em_atendimento', 'em_analise', 'resolvido', 'encerrado'];

export const TICKET_PRIORITY: Record<TicketPriority, Meta & { weight: number; slaHours: number }> = {
  baixa: { label: 'Baixa', tone: 'slate', weight: 1, slaHours: 72 },
  media: { label: 'Média', tone: 'sky', weight: 2, slaHours: 24 },
  alta: { label: 'Alta', tone: 'orange', weight: 3, slaHours: 8 },
  urgente: { label: 'Urgente', tone: 'red', weight: 4, slaHours: 4 },
};

export const PRIORITY_ORDER: TicketPriority[] = ['baixa', 'media', 'alta', 'urgente'];

/** Categorias iniciais (semente). As vigentes vêm de categoryService. */
export const TICKET_CATEGORY: Record<string, { label: string }> = {
  hardware: { label: 'Hardware' },
  software: { label: 'Software' },
  rede: { label: 'Rede e Internet' },
  sistemas: { label: 'Sistemas' },
  impressoras: { label: 'Impressoras' },
  acesso: { label: 'Acesso e permissões' },
  outros: { label: 'Outros' },
};

export const EQUIPMENT_CATEGORY: Record<EquipmentCategory, { label: string }> = {
  computador: { label: 'Computador' },
  notebook: { label: 'Notebook' },
  impressora: { label: 'Impressora' },
  monitor: { label: 'Monitor' },
  roteador: { label: 'Roteador' },
  periferico: { label: 'Periférico' },
  telefone: { label: 'Telefone IP' },
};

export const EQUIPMENT_CONDITION: Record<EquipmentCondition, Meta> = {
  novo: { label: 'Novo', tone: 'green' },
  bom: { label: 'Bom', tone: 'sky' },
  regular: { label: 'Regular', tone: 'amber' },
  ruim: { label: 'Ruim', tone: 'red' },
  manutencao: { label: 'Em manutenção', tone: 'violet' },
};

export const ROLE_META: Record<UserRole, { label: string; short: string; description: string }> = {
  admin: { label: 'Administrador', short: 'Admin', description: 'Acesso completo ao sistema' },
  tecnico: { label: 'Técnico', short: 'Técnico', description: 'Atende e resolve chamados' },
  funcionario: { label: 'Funcionário', short: 'Funcionário', description: 'Abre e acompanha solicitações' },
};

export const options = <K extends string>(record: Record<K, { label: string }>) =>
  (Object.keys(record) as K[]).map((value) => ({ value, label: record[value].label }));
