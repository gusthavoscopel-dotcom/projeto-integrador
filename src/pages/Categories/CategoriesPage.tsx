import { useEffect, useState } from 'react';
import { MoreHorizontal, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import type { Category, CategoryIcon, CategoryInput } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { usePageTitle } from '@/hooks/useUtils';
import { useToast } from '@/contexts/ToastContext';
import { categoryService, validateCategory } from '@/services/categoryService';
import { cn } from '@/utils/cn';
import {
  Button,
  ConfirmDialog,
  DataTable,
  Dropdown,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Switch,
  Textarea,
  type Column,
} from '@/components/ui';
import { CATEGORY_ICONS } from '@/components/tickets/TicketBadges';

type Row = Category & { ticketCount: number };

/** Cadastro das categorias usadas para classificar os chamados (RF06). */
export default function CategoriesPage() {
  usePageTitle('Categorias');
  const toast = useToast();
  const list = useAsync(() => categoryService.list(), [], { watch: ['categories', 'tickets'] });
  const [editing, setEditing] = useState<Row | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle(c: Row) {
    const { id: _id, ticketCount: _t, ...rest } = c;
    try {
      await categoryService.update(c.id, { ...rest, active: !c.active });
      toast.success(c.active ? 'Categoria desativada' : 'Categoria ativada', c.active ? `${c.name} não aparece mais em novos chamados.` : c.name);
    } catch (err) {
      toast.error('Não foi possível alterar', (err as Error).message);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await categoryService.remove(deleting.id);
      toast.success('Categoria excluída', deleting.name);
    } catch (err) {
      toast.error('Não foi possível excluir', (err as Error).message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const columns: Column<Row>[] = [
    {
      key: 'name',
      header: 'Categoria',
      cell: (c) => {
        const Icon = CATEGORY_ICONS[c.icon];
        return (
          <div className={cn('flex min-w-[220px] items-center gap-3', !c.active && 'opacity-60')}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-ink-2">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="font-medium text-ink">{c.name}</p>
              <p className="truncate text-xs text-muted">{c.description || 'Sem descrição.'}</p>
            </div>
          </div>
        );
      },
    },
    { key: 'count', header: 'Chamados', align: 'right', cell: (c) => <span className="num text-sm font-medium text-ink-2">{c.ticketCount}</span> },
    {
      key: 'active',
      header: 'Disponível em novos chamados',
      cell: (c) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Switch checked={c.active} onChange={() => toggle(c)} />
        </div>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      className: 'w-12',
      cell: (c) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Dropdown
            trigger={({ toggle: t, open }) => (
              <IconButton label={`Ações para ${c.name}`} size="sm" onClick={t} aria-expanded={open}>
                <MoreHorizontal className="h-4 w-4" />
              </IconButton>
            )}
            items={[
              {
                label: 'Editar',
                icon: <Pencil className="h-4 w-4" />,
                onSelect: () => {
                  setEditing(c);
                  setFormOpen(true);
                },
              },
              'separator',
              { label: 'Excluir', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(c) },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Categorias"
        description="Classificação dos problemas usada ao abrir chamados, nos filtros e nos relatórios."
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Nova categoria
          </Button>
        }
      />
      <section className="panel overflow-hidden">
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : (
          <DataTable
            label="Categorias"
            columns={columns}
            rows={list.data}
            loading={list.loading}
            rowKey={(c) => c.id}
            onRowClick={(c) => {
              setEditing(c);
              setFormOpen(true);
            }}
            empty={<EmptyState icon={<Tags />} title="Nenhuma categoria" description="Crie a primeira categoria para classificar os chamados." />}
          />
        )}
      </section>
      <CategoryFormModal open={formOpen} onClose={() => setFormOpen(false)} category={editing} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={busy}
        title="Excluir categoria?"
        description={
          deleting && deleting.ticketCount > 0 ? (
            <>
              <strong className="font-semibold text-ink">{deleting.name}</strong> tem {deleting.ticketCount} chamados no histórico e não pode ser excluída.
              Desative-a para que deixe de aparecer em novos chamados.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{deleting?.name}</strong> será removida permanentemente.
            </>
          )
        }
        confirmLabel="Excluir categoria"
      />
    </>
  );
}

const empty: CategoryInput = { name: '', description: '', icon: 'help', active: true };

function CategoryFormModal({ open, onClose, category }: { open: boolean; onClose: () => void; category: Row | null }) {
  const toast = useToast();
  const [v, setV] = useState<CategoryInput>(empty);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubmitted(false);
    setServerError(undefined);
    if (category) {
      const { id: _i, ticketCount: _t, ...rest } = category;
      setV(rest);
    } else setV(empty);
  }, [open, category]);

  const nameError = serverError ?? (submitted ? validateCategory(v).name : undefined);

  async function save() {
    setSubmitted(true);
    if (validateCategory(v).name) return;
    setBusy(true);
    try {
      if (category) await categoryService.update(category.id, v);
      else await categoryService.create(v);
      toast.success(category ? 'Categoria atualizada' : 'Categoria criada', v.name);
      onClose();
    } catch (err) {
      setServerError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? 'Editar categoria' : 'Nova categoria'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save} loading={busy}>
            {category ? 'Salvar alterações' : 'Criar categoria'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nome" required error={nameError}>
          {(id, d) => (
            <Input
              id={id}
              aria-describedby={d}
              value={v.name}
              invalid={!!nameError}
              placeholder="Ex.: Telefonia"
              onChange={(e) => {
                setV({ ...v, name: e.target.value });
                setServerError(undefined);
              }}
            />
          )}
        </Field>
        <Field label="Descrição" optional hint="Ajuda o funcionário a escolher a categoria certa.">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} className="min-h-[64px]" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />}
        </Field>
        <fieldset>
          <legend className="label-text mb-1.5">Ícone</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {(Object.keys(CATEGORY_ICONS) as CategoryIcon[]).map((key) => {
              const Icon = CATEGORY_ICONS[key];
              const active = v.icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={key}
                  onClick={() => setV({ ...v, icon: key })}
                  className={cn(
                    'focus-ring flex h-10 w-10 items-center justify-center rounded-lg border transition',
                    active ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-ring' : 'border-line text-muted hover:bg-subtle hover:text-ink',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </button>
              );
            })}
          </div>
        </fieldset>
        <Switch label="Disponível em novos chamados" checked={v.active} onChange={(active) => setV({ ...v, active })} />
      </div>
    </Modal>
  );
}
