import { useEffect, useRef } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import type { DepartmentWithStats, EmployeeInput, EmployeeView } from '@/types';
import { useForm } from '@/hooks/useForm';
import { useToast } from '@/contexts/ToastContext';
import { employeeService } from '@/services/employeeService';
import { validateEmployee } from '@/services/validation';
import { maskCpf, maskPhone } from '@/utils/masks';
import { todayISO } from '@/utils/format';
import { Avatar, Button, Field, Input, Modal, Segmented, Select } from '@/components/ui';

interface Props {
  open: boolean;
  onClose: () => void;
  employee?: EmployeeView | null;
  departments: DepartmentWithStats[];
  onSaved?: (e: EmployeeView) => void;
}

const empty: EmployeeInput = {
  name: '',
  cpf: '',
  email: '',
  phone: '',
  departmentId: '',
  role: '',
  admissionDate: todayISO(),
  status: 'ativo',
  avatarUrl: undefined,
};

export function EmployeeFormModal({ open, onClose, employee, departments, onSaved }: Props) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const editing = !!employee;
  const form = useForm<EmployeeInput>(empty, validateEmployee);
  const { values: v, set, blur, errorFor } = form;

  useEffect(() => {
    if (!open) return;
    if (employee) {
      const { id: _id, department: _d, ...rest } = employee;
      form.reset(rest);
    } else form.reset(empty);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employee]);

  async function save() {
    const ok = await form.submit(
      async (values) => {
        const saved = editing ? await employeeService.update(employee!.id, values) : await employeeService.create(values);
        onSaved?.(saved);
      },
      (msg) => toast.error(editing ? 'Não foi possível salvar as alterações' : 'Não foi possível cadastrar', msg),
    );
    if (ok) {
      toast.success(editing ? 'Alterações salvas' : 'Funcionário cadastrado', `${v.name} ${editing ? 'foi atualizado(a).' : 'já aparece na lista.'}`);
      onClose();
    }
  }

  function onPhoto(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Formato não aceito', 'Envie uma imagem JPG, PNG ou WEBP.');
    if (file.size > 600_000) return toast.error('Imagem muito grande', 'Use uma foto de até 600 KB.');
    const reader = new FileReader();
    reader.onload = () => set('avatarUrl', reader.result as string);
    reader.readAsDataURL(file);
  }

  const text = (field: keyof EmployeeInput, label: string, props: Record<string, unknown> = {}) => (
    <Field label={label} required error={errorFor(field)}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          value={(v[field] as string) ?? ''}
          invalid={!!errorFor(field)}
          onChange={(e) => set(field, e.target.value as never)}
          onBlur={() => blur(field)}
          {...props}
        />
      )}
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar funcionário' : 'Cadastrar funcionário'}
      description={editing ? 'Atualize os dados do colaborador.' : 'Campos com * são obrigatórios.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            Cancelar
          </Button>
          <Button onClick={save} loading={form.submitting}>
            {editing ? 'Salvar alterações' : 'Cadastrar funcionário'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        noValidate
        className="space-y-7"
      >
        <div className="flex items-center gap-4">
          <Avatar name={v.name || 'Novo funcionário'} src={v.avatarUrl} size="xl" />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<Camera className="h-3.5 w-3.5" />} onClick={() => fileRef.current?.click()}>
              {v.avatarUrl ? 'Trocar foto' : 'Adicionar foto'}
            </Button>
            {v.avatarUrl && (
              <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => set('avatarUrl', undefined)}>
                Remover
              </Button>
            )}
            <p className="w-full text-xs text-muted">JPG, PNG ou WEBP, até 600 KB. Sem foto, usamos as iniciais.</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-sm font-semibold text-ink">Dados pessoais</legend>
          {text('name', 'Nome completo', { placeholder: 'Ex.: Ana Beatriz Souza', autoComplete: 'off' })}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CPF" required error={errorFor('cpf')}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  value={v.cpf}
                  invalid={!!errorFor('cpf')}
                  onChange={(e) => set('cpf', maskCpf(e.target.value))}
                  onBlur={() => blur('cpf')}
                />
              )}
            </Field>
            <Field label="Telefone" required error={errorFor('phone')}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  inputMode="tel"
                  placeholder="(27) 99999-0000"
                  value={v.phone}
                  invalid={!!errorFor('phone')}
                  onChange={(e) => set('phone', maskPhone(e.target.value))}
                  onBlur={() => blur('phone')}
                />
              )}
            </Field>
          </div>
          {text('email', 'E-mail corporativo', { type: 'email', placeholder: 'nome.sobrenome@aurora.com.br' })}
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="mb-3 text-sm font-semibold text-ink">Vínculo com a empresa</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Departamento" required error={errorFor('departmentId')}>
              {(id, d) => (
                <Select
                  id={id}
                  aria-describedby={d}
                  value={v.departmentId}
                  invalid={!!errorFor('departmentId')}
                  placeholder="Selecione"
                  options={departments.map((dep) => ({ value: dep.id, label: dep.name }))}
                  onChange={(e) => set('departmentId', e.target.value)}
                  onBlur={() => blur('departmentId')}
                />
              )}
            </Field>
            {text('role', 'Cargo', { placeholder: 'Ex.: Analista Financeiro' })}
            {text('admissionDate', 'Data de admissão', { type: 'date', max: todayISO() })}
            <Field label="Situação">
              {() => (
                <div>
                  <Segmented
                    ariaLabel="Situação"
                    value={v.status}
                    onChange={(s) => set('status', s)}
                    items={[
                      { value: 'ativo', label: 'Ativo' },
                      { value: 'inativo', label: 'Inativo' },
                    ]}
                  />
                </div>
              )}
            </Field>
          </div>
        </fieldset>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
