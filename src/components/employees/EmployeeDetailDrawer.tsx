import { Link } from 'react-router-dom';
import { CalendarDays, Mail, Monitor, Pencil, Phone, Trash2 } from 'lucide-react';
import type { EmployeeView } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { ticketService } from '@/services/ticketService';
import { equipmentService } from '@/services/equipmentService';
import { formatDate, formatRelative } from '@/utils/format';
import { EQUIPMENT_CONDITION } from '@/utils/meta';
import { Avatar, Badge, Button, DetailRow, Drawer, Skeleton } from '@/components/ui';
import { StatusBadge } from '@/components/tickets/TicketBadges';

interface Props {
  employee: EmployeeView | null;
  onClose: () => void;
  onEdit: (e: EmployeeView) => void;
  onDelete: (e: EmployeeView) => void;
}

function tenure(admission: string) {
  const months = Math.floor((Date.now() - new Date(admission).getTime()) / (30.44 * 86_400_000));
  if (months < 1) return 'menos de 1 mês';
  if (months < 12) return `${months} ${months === 1 ? 'mês' : 'meses'}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'ano' : 'anos'}${months % 12 ? ` e ${months % 12} m` : ''}`;
}

export function EmployeeDetailDrawer({ employee, onClose, onEdit, onDelete }: Props) {
  const id = employee?.id;
  const related = useAsync(
    async () => {
      const [tickets, equipment] = await Promise.all([
        ticketService.listAll({ requesterId: id }),
        equipmentService.listAll(),
      ]);
      return { tickets, equipment: equipment.filter((e) => e.responsibleId === id) };
    },
    [id],
    { enabled: !!id },
  );

  return (
    <Drawer
      open={!!employee}
      onClose={onClose}
      title="Detalhes do funcionário"
      footer={
        employee && (
          <>
            <Button variant="ghost" className="mr-auto text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-400/10" icon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(employee)}>
              Excluir
            </Button>
            <Button variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(employee)}>
              Editar
            </Button>
          </>
        )
      }
    >
      {employee && (
        <div>
          <div className="flex items-center gap-4 border-b border-line px-5 py-5">
            <Avatar name={employee.name} src={employee.avatarUrl} size="xl" />
            <div className="min-w-0">
              <p className="text-lg font-semibold tracking-tight text-ink">{employee.name}</p>
              <p className="text-sm text-muted">
                {employee.role}, {employee.department?.name}
              </p>
              <div className="mt-2">
                <Badge tone={employee.status === 'ativo' ? 'green' : 'slate'} dot>
                  {employee.status === 'ativo' ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
            </div>
          </div>

          <dl className="divide-y divide-line px-5 py-2">
            <DetailRow label="CPF">
              <span className="num">{employee.cpf}</span>
            </DetailRow>
            <DetailRow label="E-mail">
              <a href={`mailto:${employee.email}`} className="inline-flex items-center gap-1.5 break-all text-brand-600 hover:underline">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {employee.email}
              </a>
            </DetailRow>
            <DetailRow label="Telefone">
              <span className="num inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-faint" />
                {employee.phone}
              </span>
            </DetailRow>
            <DetailRow label="Admissão">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-faint" />
                {formatDate(employee.admissionDate)}
                <span className="text-muted">({tenure(employee.admissionDate)})</span>
              </span>
            </DetailRow>
          </dl>

          <section className="border-t border-line px-5 py-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">Equipamentos sob responsabilidade</h3>
            {related.loading ? (
              <Skeleton className="h-12" />
            ) : related.data?.equipment.length ? (
              <ul className="space-y-2">
                {related.data.equipment.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 rounded-md border border-line px-3 py-2">
                    <Monitor className="h-4 w-4 text-faint" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{e.name}</span>
                      <span className="num block text-xs text-muted">{e.assetTag}</span>
                    </span>
                    <Badge tone={EQUIPMENT_CONDITION[e.condition].tone}>{EQUIPMENT_CONDITION[e.condition].label}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nenhum equipamento vinculado.</p>
            )}
          </section>

          <section className="border-t border-line px-5 py-5">
            <h3 className="mb-3 text-sm font-semibold text-ink">
              Chamados abertos por esta pessoa
              {related.data && <span className="num ml-1.5 font-normal text-muted">({related.data.tickets.length})</span>}
            </h3>
            {related.loading ? (
              <Skeleton className="h-16" />
            ) : related.data?.tickets.length ? (
              <ul className="divide-y divide-line rounded-md border border-line">
                {related.data.tickets.slice(0, 5).map((t) => (
                  <li key={t.id}>
                    <Link to={`/chamados/${t.id}`} className="focus-ring flex items-center gap-3 px-3 py-2.5 hover:bg-subtle">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{t.title}</span>
                        <span className="block text-xs text-muted">
                          <span className="num">{t.number}</span>, {formatRelative(t.createdAt)}
                        </span>
                      </span>
                      <StatusBadge status={t.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nenhum chamado registrado.</p>
            )}
          </section>
        </div>
      )}
    </Drawer>
  );
}
