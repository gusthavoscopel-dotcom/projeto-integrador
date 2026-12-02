import { useEffect } from 'react';
import type { DepartmentWithStats, EmployeeView, EquipmentInput, EquipmentView } from '@/types';
import { useForm } from '@/hooks/useForm';
import { useToast } from '@/contexts/ToastContext';
import { equipmentService } from '@/services/equipmentService';
import { validateEquipment } from '@/services/validation';
import { EQUIPMENT_CATEGORY, EQUIPMENT_CONDITION, options } from '@/utils/meta';
import { todayISO } from '@/utils/format';
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui';

interface Props {
  open: boolean;
  onClose: () => void;
  equipment?: EquipmentView | null;
  departments: DepartmentWithStats[];
  employees: EmployeeView[];
}

const blank = (): EquipmentInput => ({
  name: '',
  assetTag: '',
  category: 'computador',
  brand: '',
  model: '',
  responsibleId: undefined,
  departmentId: '',
  condition: 'novo',
  acquiredAt: todayISO(),
  notes: '',
});

export function EquipmentFormModal({ open, onClose, equipment, departments, employees }: Props) {
  const toast = useToast();
  const editing = !!equipment;
  const form = useForm<EquipmentInput>(blank(), validateEquipment);
  const { values: v, set, blur, errorFor } = form;

  useEffect(() => {
    if (!open) return;
    if (equipment) {
      const { id: _id, department: _d, responsible: _r, ...rest } = equipment;
      form.reset({ notes: '', ...rest });
    } else {
      form.reset(blank());
      equipmentService.nextAssetTag().then((tag) => form.set('assetTag', tag)).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, equipment]);

  const people = employees.filter((e) => e.status === 'ativo' && (!v.departmentId || e.departmentId === v.departmentId));

  async function save() {
    const ok = await form.submit(
      (values) => (editing ? equipmentService.update(equipment!.id, values) : equipmentService.create(values)),
      (msg) => toast.error('Não foi possível salvar', msg),
    );
    if (ok) {
      toast.success(editing ? 'Equipamento atualizado' : 'Equipamento cadastrado', `${v.name}, ${v.assetTag}`);
      onClose();
    }
  }

  const input = (field: keyof EquipmentInput, label: string, extra: Record<string, unknown> = {}) => (
    <Field label={label} required error={errorFor(field)}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          value={(v[field] as string) ?? ''}
          invalid={!!errorFor(field)}
          onChange={(e) => set(field, e.target.value as never)}
          onBlur={() => blur(field)}
          {...extra}
        />
      )}
    </Field>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar equipamento' : 'Cadastrar equipamento'}
      description="Campos com * são obrigatórios."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save} loading={form.submitting}>
            {editing ? 'Salvar alterações' : 'Cadastrar equipamento'}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          {input('name', 'Nome do equipamento', { placeholder: 'Ex.: Notebook Comercial 03' })}
          {input('assetTag', 'Patrimônio', { placeholder: 'PAT-00000', className: 'num uppercase' })}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Categoria" required error={errorFor('category')}>
            {(id) => (
              <Select id={id} value={v.category} onChange={(e) => set('category', e.target.value as EquipmentInput['category'])} options={options(EQUIPMENT_CATEGORY)} />
            )}
          </Field>
          {input('brand', 'Marca', { placeholder: 'Dell' })}
          {input('model', 'Modelo', { placeholder: 'Latitude 5440' })}
        </div>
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
                onChange={(e) => {
                  set('departmentId', e.target.value);
                  set('responsibleId', undefined);
                }}
                onBlur={() => blur('departmentId')}
              />
            )}
          </Field>
          <Field label="Funcionário responsável" optional hint={!v.departmentId ? 'Escolha o departamento primeiro.' : undefined}>
            {(id, d) => (
              <Select
                id={id}
                aria-describedby={d}
                disabled={!v.departmentId}
                value={v.responsibleId ?? ''}
                placeholder="Uso compartilhado"
                options={people.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(e) => set('responsibleId', e.target.value || undefined)}
              />
            )}
          </Field>
          <Field label="Estado de conservação" required>
            {(id) => (
              <Select id={id} value={v.condition} onChange={(e) => set('condition', e.target.value as EquipmentInput['condition'])} options={options(EQUIPMENT_CONDITION)} />
            )}
          </Field>
          {input('acquiredAt', 'Data de aquisição', { type: 'date', max: todayISO() })}
        </div>
        <Field label="Observações" optional>
          {(id) => <Textarea id={id} rows={2} value={v.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Garantia, número de série, acessórios…" className="min-h-[64px]" />}
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
