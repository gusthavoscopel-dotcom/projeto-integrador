import { useEffect } from 'react';
import type { DepartmentInput, DepartmentIcon as IconKey, DepartmentWithStats, EmployeeView } from '@/types';
import { useForm } from '@/hooks/useForm';
import { useToast } from '@/contexts/ToastContext';
import { departmentService } from '@/services/departmentService';
import { validateDepartment } from '@/services/validation';
import { cn } from '@/utils/cn';
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui';
import { DEPARTMENT_ICONS } from './DepartmentIcon';

interface Props {
  open: boolean;
  onClose: () => void;
  department?: DepartmentWithStats | null;
  employees: EmployeeView[];
}

const empty: DepartmentInput = { name: '', code: '', description: '', managerId: undefined, location: '', icon: 'building' };

export function DepartmentFormModal({ open, onClose, department, employees }: Props) {
  const toast = useToast();
  const editing = !!department;
  const form = useForm<DepartmentInput>(empty, validateDepartment);
  const { values: v, set, blur, errorFor } = form;

  useEffect(() => {
    if (!open) return;
    if (department) {
      const { name, code, description, managerId, location, icon } = department;
      form.reset({ name, code, description, managerId, location, icon });
    } else form.reset(empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, department]);

  // Ao editar, o responsável deve ser alguém do próprio setor
  const candidates = editing ? employees.filter((e) => e.departmentId === department!.id) : employees;

  async function save() {
    const ok = await form.submit(
      (values) => (editing ? departmentService.update(department!.id, values) : departmentService.create(values)),
      (msg) => toast.error('Não foi possível salvar', msg),
    );
    if (ok) {
      toast.success(editing ? 'Departamento atualizado' : 'Departamento criado', v.name);
      onClose();
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Editar departamento' : 'Novo departamento'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save} loading={form.submitting}>
            {editing ? 'Salvar alterações' : 'Criar departamento'}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
          <Field label="Nome" required error={errorFor('name')}>
            {(id, d) => (
              <Input id={id} aria-describedby={d} value={v.name} invalid={!!errorFor('name')} onChange={(e) => set('name', e.target.value)} onBlur={() => blur('name')} placeholder="Ex.: Jurídico" />
            )}
          </Field>
          <Field label="Sigla" required error={errorFor('code')}>
            {(id, d) => (
              <Input id={id} aria-describedby={d} value={v.code} maxLength={5} invalid={!!errorFor('code')} onChange={(e) => set('code', e.target.value.toUpperCase())} onBlur={() => blur('code')} placeholder="JUR" />
            )}
          </Field>
        </div>
        <Field label="Descrição" optional>
          {(id) => <Textarea id={id} rows={2} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="O que este setor faz" className="min-h-[64px]" />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Localização" required error={errorFor('location')}>
            {(id, d) => (
              <Input id={id} aria-describedby={d} value={v.location} invalid={!!errorFor('location')} onChange={(e) => set('location', e.target.value)} onBlur={() => blur('location')} placeholder="Bloco B, 2º andar" />
            )}
          </Field>
          <Field label="Responsável" optional hint={editing ? 'Somente pessoas deste departamento.' : undefined}>
            {(id, d) => (
              <Select
                id={id}
                aria-describedby={d}
                value={v.managerId ?? ''}
                onChange={(e) => set('managerId', e.target.value || undefined)}
                placeholder="Sem responsável"
                options={candidates.map((e) => ({ value: e.id, label: e.name }))}
              />
            )}
          </Field>
        </div>
        <fieldset>
          <legend className="label-text mb-1.5">Ícone</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {(Object.keys(DEPARTMENT_ICONS) as IconKey[]).map((key) => {
              const Icon = DEPARTMENT_ICONS[key];
              const active = v.icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={key}
                  onClick={() => set('icon', key)}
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
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
