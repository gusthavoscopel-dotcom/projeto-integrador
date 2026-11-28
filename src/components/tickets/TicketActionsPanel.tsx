import { useEffect, useState } from 'react';
import { Lock, UserCheck, UserRoundCog } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { employeeService } from '@/services/employeeService';
import type { SessionUser, TicketStatus, TicketView } from '@/types';
import type { TicketActions } from '@/services/ticketRules';
import { ticketService } from '@/services/ticketService';
import { useToast } from '@/contexts/ToastContext';
import { TICKET_STATUS } from '@/utils/meta';
import { Button, ConfirmDialog, Field, Input, PersonCell, Select } from '@/components/ui';

interface Props {
  ticket: TicketView;
  user: SessionUser;
  actions: TicketActions;
}

/** Ações de atendimento: assumir, alterar status e encerrar. */
export function TicketActionsPanel({ ticket, user, actions }: Props) {
  const toast = useToast();
  const [next, setNext] = useState<TicketStatus | ''>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'assume' | 'assign' | 'status' | 'close' | null>(null);
  const [assignee, setAssignee] = useState('');
  const technicians = useAsync(() => employeeService.technicians(), [], { enabled: actions.canAssignOther, watch: ['users'] });
  const [confirmClose, setConfirmClose] = useState(false);

  useEffect(() => {
    setNext('');
    setNote('');
  }, [ticket.status]);

  async function run(kind: 'assume' | 'assign' | 'status' | 'close', fn: () => Promise<unknown>, success: string) {
    setBusy(kind);
    try {
      await fn();
      toast.success(success, ticket.number);
    } catch (err) {
      toast.error('Ação não concluída', (err as Error).message);
    } finally {
      setBusy(null);
      setConfirmClose(false);
    }
  }

  const finished = ticket.status === 'encerrado';

  return (
    <section className="panel" aria-labelledby="att-title">
      <header className="px-5 pb-3 pt-4">
        <h2 id="att-title" className="text-md font-semibold tracking-tight text-ink">
          Atendimento
        </h2>
      </header>
      <div className="space-y-5 px-5 pb-5">
        <div>
          <p className="mb-2 text-sm text-muted">Técnico responsável</p>
          {ticket.technician ? (
            <PersonCell name={ticket.technician.name} detail={ticket.technician.role} src={ticket.technician.avatarUrl} />
          ) : (
            <p className="text-sm text-ink-2">Ninguém assumiu este chamado ainda.</p>
          )}
          {actions.canAssume && (
            <Button
              className="mt-3 w-full"
              icon={<UserCheck className="h-4 w-4" />}
              loading={busy === 'assume'}
              onClick={() => run('assume', () => ticketService.assume(ticket.id, user), ticket.technician ? 'Atendimento transferido para você' : 'Você assumiu o atendimento')}
            >
              {ticket.technician ? 'Assumir no lugar' : 'Assumir atendimento'}
            </Button>
          )}
        </div>

        {actions.canAssignOther && (
          <div className="space-y-3 border-t border-line pt-5">
            <Field label="Atribuir a um técnico" hint="O técnico escolhido recebe uma notificação.">
              {(id, d) => (
                <Select
                  id={id}
                  aria-describedby={d}
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  placeholder="Selecione o técnico"
                  options={(technicians.data ?? [])
                    .filter((t) => t.id !== ticket.technicianId)
                    .map((t) => ({ value: t.id, label: `${t.name}, ${t.role}` }))}
                />
              )}
            </Field>
            <Button
              variant="secondary"
              className="w-full"
              icon={<UserRoundCog className="h-4 w-4" />}
              disabled={!assignee}
              loading={busy === 'assign'}
              onClick={() =>
                run('assign', () => ticketService.assign(ticket.id, assignee, user), 'Chamado atribuído').then(() => setAssignee(''))
              }
            >
              Atribuir chamado
            </Button>
          </div>
        )}

        {actions.canChangeStatus && actions.nextStatuses.length > 0 && (
          <div className="space-y-3 border-t border-line pt-5">
            <Field label="Alterar status">
              {(id) => (
                <Select
                  id={id}
                  value={next}
                  onChange={(e) => setNext(e.target.value as TicketStatus)}
                  placeholder={`Atual: ${TICKET_STATUS[ticket.status].label}`}
                  options={actions.nextStatuses.map((s) => ({ value: s, label: TICKET_STATUS[s].label }))}
                />
              )}
            </Field>
            {next && (
              <Field label="Motivo" optional>
                {(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: aguardando peça do fornecedor" />}
              </Field>
            )}
            <Button
              variant="secondary"
              className="w-full"
              disabled={!next}
              loading={busy === 'status'}
              onClick={() => next && run('status', () => ticketService.changeStatus(ticket.id, next, user, note), `Status alterado para ${TICKET_STATUS[next].label}`)}
            >
              Aplicar status
            </Button>
          </div>
        )}

        {actions.canClose && (
          <div className="border-t border-line pt-5">
            <p className="mb-3 text-sm text-muted">A solução foi aplicada. Encerre quando o solicitante confirmar que está tudo certo.</p>
            <Button variant="inverse" className="w-full" icon={<Lock className="h-4 w-4" />} onClick={() => setConfirmClose(true)}>
              Encerrar atendimento
            </Button>
          </div>
        )}

        {finished && (
          <p className="flex items-center gap-2 border-t border-line pt-5 text-sm text-muted">
            <Lock className="h-4 w-4" /> Atendimento encerrado. O chamado fica disponível apenas para consulta.
          </p>
        )}
        {!actions.canAssume && !actions.canChangeStatus && !actions.canClose && !finished && user.role === 'funcionario' && (
          <p className="border-t border-line pt-5 text-sm text-muted">
            Você será avisado a cada atualização. Use as observações abaixo para falar com o técnico.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        onConfirm={() => run('close', () => ticketService.close(ticket.id, user), 'Atendimento encerrado')}
        loading={busy === 'close'}
        tone="primary"
        title="Encerrar atendimento?"
        description="Depois de encerrado, o chamado não aceita novas observações nem mudanças de status."
        confirmLabel="Encerrar atendimento"
      />
    </section>
  );
}
