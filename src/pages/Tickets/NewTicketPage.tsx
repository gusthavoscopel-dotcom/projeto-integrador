import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Copy, Plus } from 'lucide-react';
import type { TicketCategory, TicketInput, TicketPriority, TicketView } from '@/types';
import { useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { useForm } from '@/hooks/useForm';
import { usePageTitle } from '@/hooks/useUtils';
import { ticketService } from '@/services/ticketService';
import { employeeService } from '@/services/employeeService';
import { equipmentService } from '@/services/equipmentService';
import { departmentService } from '@/services/departmentService';
import { validateTicket } from '@/services/validation';
import { PRIORITY_ORDER, TICKET_PRIORITY } from '@/utils/meta';
import { useCategories } from '@/contexts/CategoriesContext';
import { cn } from '@/utils/cn';
import { Button, ButtonLink, Field, FileUpload, Input, PageHeader, Panel, Select, Textarea } from '@/components/ui';
import { PriorityBadge, useCategoryIcon } from '@/components/tickets/TicketBadges';

const PRIORITY_HELP: Record<TicketPriority, string> = {
  baixa: 'Dúvida ou pedido sem pressa',
  media: 'Atrapalha, mas dá para trabalhar',
  alta: 'Impede parte do trabalho',
  urgente: 'Setor parado ou cliente afetado',
};

export default function NewTicketPage() {
  usePageTitle('Abrir chamado');
  const user = useUser();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [created, setCreated] = useState<TicketView | null>(null);
  const categories = useCategories();
  const iconFor = useCategoryIcon();

  const me = useAsync(() => employeeService.getById(user.employeeId), [user.employeeId]);
  const equipment = useAsync(() => equipmentService.listAll(), []);
  const departments = useAsync(() => departmentService.list(), []);

  const presetEquipment = params.get('equipamento') ?? undefined;
  const presetCategory = (params.get('categoria') as TicketCategory) ?? undefined;

  const initial: TicketInput = {
    title: '',
    description: '',
    category: presetCategory ?? (presetEquipment ? 'hardware' : ('' as TicketCategory)),
    priority: 'media',
    departmentId: '',
    equipmentId: presetEquipment,
    attachments: [],
  };
  const form = useForm<TicketInput>(initial, validateTicket);
  const { values: v, set, blur, errorFor } = form;

  // Departamento do solicitante como padrão
  useEffect(() => {
    if (me.data && !v.departmentId) set('departmentId', me.data.departmentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.data]);
  const departmentId = v.departmentId;

  const equipmentOptions = useMemo(() => {
    const all = equipment.data ?? [];
    const mine = all.filter((e) => e.responsibleId === user.employeeId);
    const dept = all.filter((e) => e.departmentId === departmentId && e.responsibleId !== user.employeeId);
    return [
      ...mine.map((e) => ({ value: e.id, label: `${e.name} (${e.assetTag}), meu` })),
      ...dept.map((e) => ({ value: e.id, label: `${e.name} (${e.assetTag})` })),
    ];
  }, [equipment.data, departmentId, user.employeeId]);

  async function submit() {
    let result: TicketView | null = null;
    const ok = await form.submit(
      async (values) => {
        result = await ticketService.create(values, user);
      },
      (msg) => toast.error('Não foi possível registrar o chamado', msg),
    );
    if (ok && result) setCreated(result);
  }

  if (created)
    return (
      <Success
        ticket={created}
        onNew={() => {
          setCreated(null);
          form.reset({ ...initial, category: '' as TicketCategory, equipmentId: undefined, departmentId: me.data?.departmentId ?? '' });
        }}
      />
    );

  const descLength = v.description.trim().length;

  return (
    <>
      <PageHeader
        title="Abrir chamado"
        description="Conte o que está acontecendo. Quanto mais detalhes, mais rápido o atendimento."
        breadcrumb={[{ label: 'Chamados', to: '/chamados' }, { label: 'Novo chamado' }]}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="panel space-y-6 p-5 sm:p-6 lg:col-span-8"
        >
          <Field label="Título do problema" required error={errorFor('title')} hint="Ex.: Impressora do financeiro não imprime">
            {(id, d) => (
              <Input
                id={id}
                aria-describedby={d}
                value={v.title}
                maxLength={90}
                invalid={!!errorFor('title')}
                onChange={(e) => set('title', e.target.value)}
                onBlur={() => blur('title')}
                placeholder="Resuma o problema em uma frase"
              />
            )}
          </Field>

          <fieldset>
            <legend className="label-text mb-1.5 flex items-baseline gap-1">
              Categoria <span className="text-red-500">*</span>
            </legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {categories.active.map(({ id: c, name, description }) => {
                const Icon = iconFor(c);
                const active = v.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => set('category', c)}
                    className={cn(
                      'focus-ring flex items-center gap-2.5 rounded-md border px-3 py-2.5 text-left text-sm font-medium transition',
                      active ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-ring' : 'border-line text-ink-2 hover:border-line-strong hover:bg-subtle',
                    )}
                  >
                    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand-600' : 'text-faint')} />
                    <span className="leading-tight" title={description}>{name}</span>
                  </button>
                );
              })}
            </div>
            {errorFor('category') && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errorFor('category')}</p>}
          </fieldset>

          <fieldset>
            <legend className="label-text mb-1.5">Prioridade</legend>
            <div role="radiogroup" className="grid gap-2 sm:grid-cols-4">
              {PRIORITY_ORDER.map((p) => {
                const active = v.priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => set('priority', p)}
                    className={cn(
                      'focus-ring rounded-md border px-3 py-2.5 text-left transition',
                      active ? 'border-brand-500 bg-brand-50 shadow-ring' : 'border-line hover:border-line-strong hover:bg-subtle',
                    )}
                  >
                    <PriorityBadge priority={p} />
                    <span className="mt-1 block text-xs text-muted">{PRIORITY_HELP[p]}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted">
              Prazo de solução para prioridade {TICKET_PRIORITY[v.priority].label.toLowerCase()}: até {TICKET_PRIORITY[v.priority].slaHours} horas.
            </p>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Equipamento relacionado" optional hint="Seus equipamentos aparecem primeiro.">
              {(id, d) => (
                <Select
                  id={id}
                  aria-describedby={d}
                  value={v.equipmentId ?? ''}
                  onChange={(e) => set('equipmentId', e.target.value || undefined)}
                  placeholder="Nenhum ou não sei"
                  options={equipmentOptions}
                />
              )}
            </Field>
            <Field label="Departamento" required error={errorFor('departmentId')}>
              {(id, d) => (
                <Select
                  id={id}
                  aria-describedby={d}
                  value={departmentId}
                  onChange={(e) => set('departmentId', e.target.value)}
                  placeholder="Selecione"
                  options={(departments.data ?? []).map((dep) => ({ value: dep.id, label: dep.name }))}
                />
              )}
            </Field>
          </div>

          <Field label="Descrição detalhada" required error={errorFor('description')}>
            {(id, d) => (
              <div>
                <Textarea
                  id={id}
                  aria-describedby={d}
                  rows={6}
                  value={v.description}
                  invalid={!!errorFor('description')}
                  onChange={(e) => set('description', e.target.value)}
                  onBlur={() => blur('description')}
                  placeholder={'O que aconteceu? Desde quando?\nAparece alguma mensagem de erro?\nAlguém mais do setor tem o mesmo problema?'}
                />
                <p className={cn('num mt-1 text-right text-xs', descLength < 20 ? 'text-faint' : 'text-emerald-700 dark:text-emerald-400')}>
                  {descLength < 20 ? `${descLength}/20 caracteres mínimos` : `${descLength} caracteres`}
                </p>
              </div>
            )}
          </Field>

          <div>
            <p className="label-text mb-1.5">
              Anexos <span className="text-xs font-normal text-faint">(opcional)</span>
            </p>
            <FileUpload value={v.attachments} onChange={(a) => set('attachments', a)} onError={(m) => toast.error('Arquivo não anexado', m)} />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Cancelar
            </Button>
            <Button type="submit" size="lg" loading={form.submitting}>
              Registrar chamado
            </Button>
          </div>
        </form>

        <aside className="space-y-6 lg:col-span-4">
          <Panel title="Dicas para um bom chamado">
            <ul className="space-y-3 text-sm text-ink-2">
              {[
                'Diga o que você estava fazendo quando o problema começou.',
                'Copie a mensagem de erro exatamente como aparece, ou anexe um print.',
                'Informe se o problema impede totalmente o seu trabalho.',
                'Um chamado por problema facilita o acompanhamento.',
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  {t}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="O que acontece depois">
            <ol className="space-y-4">
              {[
                ['Você recebe um protocolo', 'Use o número para acompanhar o andamento.'],
                ['Um técnico assume', 'Você é avisado quando alguém começar o atendimento.'],
                ['Solução registrada', 'O técnico descreve o que foi feito e encerra o chamado.'],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-xs font-semibold text-muted">
                    {i + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-ink">{title}</p>
                    <p className="text-sm text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Panel>
        </aside>
      </div>
    </>
  );
}

function Success({ ticket, onNew }: { ticket: TicketView; onNew: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(ticket.number);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* área de transferência indisponível */
    }
  };

  return (
    <div className="mx-auto max-w-lg py-8 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 ring-8 ring-emerald-50/50 dark:bg-emerald-400/10 dark:ring-emerald-400/5">
        <svg viewBox="0 0 24 24" className="h-8 w-8 text-emerald-600 dark:text-emerald-400" fill="none" aria-hidden>
          <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24" className="animate-draw-check" />
        </svg>
      </div>
      <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em] text-ink">Chamado registrado</h1>
      <p className="mt-2 text-base text-muted">A equipe de TI já foi avisada. Guarde o número do protocolo para acompanhar.</p>

      <div className="panel mx-auto mt-8 overflow-hidden text-left">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-line-strong bg-subtle/50 px-5 py-4">
          <div>
            <p className="text-xs text-muted">Protocolo</p>
            <p className="num text-2xl font-semibold tracking-[-0.01em] text-ink">{ticket.number}</p>
          </div>
          <Button variant="secondary" size="sm" icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} onClick={copy}>
            {copied ? 'Copiado' : 'Copiar'}
          </Button>
        </div>
        <dl className="space-y-2 px-5 py-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Assunto</dt>
            <dd className="text-right font-medium text-ink">{ticket.title}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Categoria</dt>
            <dd className="text-ink">
              <CategoryText id={ticket.category} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Prioridade</dt>
            <dd>
              <PriorityBadge priority={ticket.priority} />
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Prazo de solução</dt>
            <dd className="text-ink">até {TICKET_PRIORITY[ticket.priority].slaHours} horas</dd>
          </div>
          {ticket.attachments.length > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Anexos</dt>
              <dd className="text-ink">{ticket.attachments.length}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-8 flex flex-col justify-center gap-2 sm:flex-row">
        <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={onNew}>
          Abrir outro chamado
        </Button>
        <ButtonLink to={`/chamados/${ticket.id}`}>Acompanhar chamado</ButtonLink>
      </div>
    </div>
  );
}

function CategoryText({ id }: { id: string }) {
  return <>{useCategories().label(id)}</>;
}
