import { useEffect, useState } from 'react';
import { MessageSquare, Stethoscope, Wrench } from 'lucide-react';
import type { SessionUser, TicketView } from '@/types';
import type { TicketActions } from '@/services/ticketRules';
import { ticketService } from '@/services/ticketService';
import { useToast } from '@/contexts/ToastContext';
import { Avatar, Button, Tabs, Textarea } from '@/components/ui';

type Mode = 'comment' | 'diagnosis' | 'solution';

interface Props {
  ticket: TicketView;
  user: SessionUser;
  actions: TicketActions;
}

const COPY: Record<Mode, { placeholder: string; button: string; done: string }> = {
  comment: {
    placeholder: 'Escreva uma observação, pergunta ou atualização para o chamado…',
    button: 'Adicionar observação',
    done: 'Observação adicionada',
  },
  diagnosis: {
    placeholder: 'Qual é a causa do problema? Ex.: cabo de rede rompido na mesa 12.',
    button: 'Registrar diagnóstico',
    done: 'Diagnóstico registrado',
  },
  solution: {
    placeholder: 'O que foi feito para resolver? Ex.: cabo substituído e conexão testada.',
    button: 'Salvar solução e marcar como resolvido',
    done: 'Chamado marcado como resolvido',
  },
};

/** Caixa para registrar observações, diagnóstico e solução do chamado. */
export function TicketComposer({ ticket, user, actions }: Props) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('comment');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode === 'diagnosis') setText(ticket.diagnosis ?? '');
    else if (mode === 'solution') setText(ticket.solution ?? '');
    else setText('');
  }, [mode, ticket.diagnosis, ticket.solution]);

  const tabs = [
    { value: 'comment' as Mode, label: 'Observação', icon: <MessageSquare className="h-3.5 w-3.5" /> },
    ...(actions.canDiagnose ? [{ value: 'diagnosis' as Mode, label: 'Diagnóstico', icon: <Stethoscope className="h-3.5 w-3.5" /> }] : []),
    ...(actions.canSolve ? [{ value: 'solution' as Mode, label: 'Solução aplicada', icon: <Wrench className="h-3.5 w-3.5" /> }] : []),
  ];

  async function send() {
    setBusy(true);
    try {
      if (mode === 'comment') await ticketService.addComment(ticket.id, text, user);
      if (mode === 'diagnosis') await ticketService.saveDiagnosis(ticket.id, text, user);
      if (mode === 'solution') await ticketService.saveSolution(ticket.id, text, user);
      toast.success(COPY[mode].done, ticket.number);
      if (mode !== 'diagnosis') setText('');
      if (mode === 'solution') setMode('comment');
    } catch (err) {
      toast.error('Não foi possível salvar', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!actions.canComment) return null;

  return (
    <div className="rounded-lg border border-line bg-surface">
      {tabs.length > 1 && <Tabs className="px-3 pt-1" items={tabs} value={mode} onChange={setMode} />}
      <div className="flex gap-3 p-4">
        <Avatar name={user.name} size="md" className="hidden sm:inline-flex" />
        <div className="min-w-0 flex-1">
          <Textarea
            aria-label={COPY[mode].button}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={COPY[mode].placeholder}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && text.trim()) send();
            }}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-faint">
              {mode === 'comment' ? 'Visível para o solicitante e a equipe de suporte.' : 'Ctrl + Enter também envia.'}
            </p>
            <Button size="sm" onClick={send} loading={busy} disabled={!text.trim()}>
              {COPY[mode].button}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
