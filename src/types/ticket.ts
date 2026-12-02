export type TicketStatus = 'aberto' | 'em_atendimento' | 'em_analise' | 'resolvido' | 'encerrado';

export type TicketPriority = 'baixa' | 'media' | 'alta' | 'urgente';

/** Chave da categoria. As categorias são cadastradas pelo administrador (ver types/category.ts). */
export type TicketCategory = string;

export interface Attachment {
  id: string;
  name: string;
  size: number; // bytes
  type: string; // MIME
  previewUrl?: string; // data URL (apenas imagens, no front-end)
}

export type TicketEventType =
  | 'created'
  | 'assigned'
  | 'status_changed'
  | 'comment'
  | 'diagnosis'
  | 'solution'
  | 'closed'
  | 'priority_changed';

export interface TicketEvent {
  id: string;
  type: TicketEventType;
  authorId: string; // id do funcionário que fez a ação
  createdAt: string; // ISO
  message?: string;
  from?: string;
  to?: string;
  /** Nomes já resolvidos pela API */
  authorName?: string;
  toName?: string;
}

export interface Ticket {
  id: string;
  number: string; // protocolo exibido, ex.: CH-2026-0142
  title: string;
  description: string;
  requesterId: string;
  departmentId: string;
  equipmentId?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  technicianId?: string;
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  diagnosis?: string;
  solution?: string;
  attachments: Attachment[];
  timeline: TicketEvent[];
}

export interface TicketInput {
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  departmentId: string;
  equipmentId?: string;
  attachments: Attachment[];
}

export interface TicketFilters {
  search?: string; // número do chamado ou nome do solicitante
  status?: TicketStatus | 'ativos';
  priority?: TicketPriority;
  category?: TicketCategory;
  requesterId?: string;
  technicianId?: string;
  departmentId?: string;
}

/** Referência resumida a pessoas/registros relacionados, já resolvida pela API. */
export interface PersonRef {
  id: string;
  name: string;
  role: string;
  avatarUrl?: string;
}

export interface TicketView extends Ticket {
  requester?: PersonRef;
  technician?: PersonRef;
  department?: { id: string; name: string; code: string };
  equipment?: { id: string; name: string; assetTag: string };
}
