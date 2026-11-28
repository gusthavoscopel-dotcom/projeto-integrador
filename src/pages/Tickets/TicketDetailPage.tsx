import { useParams } from 'react-router-dom';
import { CalendarClock, Clock3, FileText, Monitor, Paperclip } from 'lucide-react';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { ticketService } from '@/services/ticketService';
import { employeeService } from '@/services/employeeService';
import { getTicketActions } from '@/services/ticketRules';
import { TICKET_PRIORITY } from '@/utils/meta';
import { formatBytes, formatDateTime, formatRelative } from '@/utils/format';
import { SLA_TONE, slaInfo } from '@/utils/sla';
import { Badge, ButtonLink, DetailRow, EmptyState, ErrorState, PageHeader, Panel, PersonCell, Skeleton } from '@/components/ui';
import { CategoryLabel, PriorityBadge, StatusBadge } from '@/components/tickets/TicketBadges';
import { TicketProgress } from '@/components/tickets/StatusFlow';
import { TicketTimeline } from '@/components/tickets/TicketTimeline';
import { TicketComposer } from '@/components/tickets/TicketComposer';
import { TicketActionsPanel } from '@/components/tickets/TicketActionsPanel';
import { ForbiddenPage } from '@/pages/System/ForbiddenPage';

export default function TicketDetailPage() {
  const { id = '' } = useParams();
  const user = useUser();
  const { can } = useAuth();
  const ticket = useAsync(() => ticketService.getById(id), [id], { watch: ['tickets'] });
  const people = useAsync(() => employeeService.listAll(), []);
  usePageTitle(ticket.data?.number ?? 'Chamado');

  if (ticket.error) {
    return (
      <div className="panel">
        {ticket.error.message.includes('não encontrado') ? (
          <EmptyState
            icon={<FileText />}
            title="Chamado não encontrado"
            description="Ele pode ter sido removido ou o endereço está incorreto."
            action={<ButtonLink to="/chamados" variant="secondary">Voltar para chamados</ButtonLink>}
          />
        ) : (
          <ErrorState message={ticket.error.message} onRetry={ticket.reload} />
        )}
      </div>
    );
  }

  const t = ticket.data;
  if (t && !can('tickets.view_all') && t.requesterId !== user.employeeId) return <ForbiddenPage />;

  const authorName = (pid: string) => people.data?.find((p) => p.id === pid)?.name ?? 'Usuário removido';
  const actions = t ? getTicketActions(t, user) : null;
  const sla = t ? slaInfo(t) : null;

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: can('tickets.view_all') ? 'Chamados' : 'Meus chamados', to: '/chamados' }, { label: t?.number ?? '…' }]}
        title={t?.title ?? 'Carregando chamado…'}
        description={
          t && (
            <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="num font-medium text-ink-2">{t.number}</span>
              <StatusBadge status={t.status} />
              <PriorityBadge priority={t.priority} />
              <CategoryLabel category={t.category} />
            </span>
          )
        }
      />

      {!t || !actions || !sla ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-lg lg:col-span-8" />
          <Skeleton className="h-96 rounded-lg lg:col-span-4" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="panel px-4 py-5 sm:px-8">
            <TicketProgress ticket={t} />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <Panel title="Descrição do problema">
                <p className="whitespace-pre-line text-base leading-relaxed text-ink-2">{t.description}</p>
                {t.equipment && (
                  <p className="mt-4 inline-flex items-center gap-2 rounded-md border border-line bg-subtle/50 px-3 py-2 text-sm text-ink-2">
                    <Monitor className="h-4 w-4 text-faint" />
                    {t.equipment.name}
                    <span className="num text-muted">{t.equipment.assetTag}</span>
                  </p>
                )}
                {t.attachments.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-ink">
                      <Paperclip className="h-3.5 w-3.5" /> Anexos ({t.attachments.length})
                    </p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {t.attachments.map((a) => (
                        <li key={a.id} className="flex items-center gap-3 rounded-md border border-line p-2">
                          {a.previewUrl ? (
                            <a href={a.previewUrl} target="_blank" rel="noreferrer" className="focus-ring rounded">
                              <img src={a.previewUrl} alt={a.name} className="h-12 w-12 rounded object-cover" />
                            </a>
                          ) : (
                            <span className="flex h-12 w-12 items-center justify-center rounded bg-subtle text-muted">
                              <FileText className="h-5 w-5" />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-ink">{a.name}</span>
                            <span className="block text-xs text-muted">{formatBytes(a.size)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </Panel>

              {(t.diagnosis || t.solution) && (
                <div className="grid gap-6 sm:grid-cols-2">
                  <Panel title="Diagnóstico">
                    <p className="text-base text-ink-2">{t.diagnosis ?? 'Ainda não registrado.'}</p>
                  </Panel>
                  <Panel title="Solução aplicada">
                    <p className="text-base text-ink-2">{t.solution ?? 'Ainda não registrada.'}</p>
                  </Panel>
                </div>
              )}

              <section aria-labelledby="hist-title">
                <h2 id="hist-title" className="mb-3 text-md font-semibold tracking-tight text-ink">
                  Linha do tempo
                </h2>
                <div className="space-y-6">
                  <TicketComposer ticket={t} user={user} actions={actions} />
                  <div className="panel p-5">
                    <TicketTimeline events={t.timeline} authorName={authorName} />
                  </div>
                </div>
              </section>
            </div>

            <aside className="space-y-6 lg:col-span-4">
              <TicketActionsPanel ticket={t} user={user} actions={actions} />

              <Panel title="Informações">
                <dl className="-my-2 divide-y divide-line">
                  <DetailRow label="Solicitante">
                    {t.requester ? <PersonCell name={t.requester.name} detail={t.requester.role} size="sm" /> : 'Usuário removido'}
                  </DetailRow>
                  <DetailRow label="Departamento">{t.department?.name ?? '—'}</DetailRow>
                  <DetailRow label="Categoria">
                    <CategoryLabel category={t.category} />
                  </DetailRow>
                  <DetailRow label="Prioridade">
                    <PriorityBadge priority={t.priority} />
                  </DetailRow>
                  <DetailRow label="Abertura">
                    <span className="text-sm">{formatDateTime(t.createdAt)}</span>
                  </DetailRow>
                  <DetailRow label="Atualização">
                    <span className="text-sm">{formatRelative(t.updatedAt)}</span>
                  </DetailRow>
                  {t.closedAt && (
                    <DetailRow label="Encerramento">
                      <span className="text-sm">{formatDateTime(t.closedAt)}</span>
                    </DetailRow>
                  )}
                </dl>
              </Panel>

              <Panel title="Prazo de atendimento">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
                    {sla.state === 'met' || sla.state === 'missed' ? <Clock3 className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                  </span>
                  <div>
                    <Badge tone={SLA_TONE[sla.state]}>{sla.label}</Badge>
                    <p className="mt-1.5 text-sm text-muted">
                      Prioridade {TICKET_PRIORITY[t.priority].label.toLowerCase()}: solução em até {sla.hours} horas.
                      {!t.resolvedAt && ` Limite: ${formatDateTime(sla.deadline)}.`}
                    </p>
                  </div>
                </div>
              </Panel>
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
