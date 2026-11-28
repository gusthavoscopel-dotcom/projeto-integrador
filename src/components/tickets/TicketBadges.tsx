import {
  AppWindow,
  Camera,
  Cpu,
  Database,
  HelpCircle,
  KeyRound,
  Mail,
  Printer,
  Server,
  ShieldCheck,
  Smartphone,
  Wifi,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryIcon, TicketCategory, TicketPriority, TicketStatus } from '@/types';
import { TICKET_PRIORITY, TICKET_STATUS } from '@/utils/meta';
import { useCategories } from '@/contexts/CategoriesContext';
import { cn } from '@/utils/cn';
import { Badge } from '@/components/ui';

export function StatusBadge({ status }: { status: TicketStatus }) {
  const meta = TICKET_STATUS[status];
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

const PRIORITY_BAR: Record<TicketPriority, string> = {
  baixa: 'bg-slate-400',
  media: 'bg-sky-500',
  alta: 'bg-orange-500',
  urgente: 'bg-red-500',
};

/** Prioridade como "sinal" de 4 barras + rótulo: lê-se pela altura, não só pela cor. */
export function PriorityBadge({ priority, showLabel = true }: { priority: TicketPriority; showLabel?: boolean }) {
  const meta = TICKET_PRIORITY[priority];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-ink-2" title={`Prioridade ${meta.label}`}>
      <span className="flex h-3.5 items-end gap-[2px]" aria-hidden>
        {[1, 2, 3, 4].map((level) => (
          <span
            key={level}
            className={cn('w-[3px] rounded-[1px]', level <= meta.weight ? PRIORITY_BAR[priority] : 'bg-line-strong')}
            style={{ height: `${4 + level * 2.5}px` }}
          />
        ))}
      </span>
      {showLabel ? <span className={cn(priority === 'urgente' && 'font-semibold text-red-600 dark:text-red-400')}>{meta.label}</span> : <span className="sr-only">{meta.label}</span>}
    </span>
  );
}

export const CATEGORY_ICONS: Record<CategoryIcon, LucideIcon> = {
  cpu: Cpu,
  app: AppWindow,
  wifi: Wifi,
  server: Server,
  printer: Printer,
  key: KeyRound,
  help: HelpCircle,
  phone: Smartphone,
  mail: Mail,
  shield: ShieldCheck,
  database: Database,
  camera: Camera,
};

/** Ícone da categoria (com padrão para categorias desconhecidas). */
export function useCategoryIcon() {
  const { get } = useCategories();
  return (id: string): LucideIcon => CATEGORY_ICONS[get(id)?.icon ?? 'help'] ?? HelpCircle;
}

export function CategoryLabel({ category, className }: { category: TicketCategory; className?: string }) {
  const { label } = useCategories();
  const Icon = useCategoryIcon()(category);
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-sm text-ink-2', className)}>
      <Icon className="h-3.5 w-3.5 text-faint" />
      {label(category)}
    </span>
  );
}
