import { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Lock, MoreHorizontal, Pencil, Trash2, Unlock, UserPlus, UsersRound } from 'lucide-react';
import type { UserAccountView, UserRole } from '@/types';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce, usePageTitle } from '@/hooks/useUtils';
import { useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { userService } from '@/services/userService';
import { ROLE_META } from '@/utils/meta';
import { formatRelative } from '@/utils/format';
import {
  Badge,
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
  PersonCell,
  SearchInput,
  Segmented,
  Select,
  Switch,
  Toolbar,
  type Column,
} from '@/components/ui';

type RoleFilter = 'todos' | UserRole;
const ROLE_TONE = { admin: 'violet', tecnico: 'blue', funcionario: 'neutral' } as const;
const roleOptions = (Object.keys(ROLE_META) as UserRole[]).map((r) => ({ value: r, label: ROLE_META[r].label }));

/** Gerenciamento de usuários: login, perfil de acesso e bloqueio (RF01 / RNF Segurança). */
export default function UsersPage() {
  usePageTitle('Usuários');
  const me = useUser();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<RoleFilter>('todos');
  const debounced = useDebounce(search, 250);
  const list = useAsync(() => userService.list({ search: debounced, role: role === 'todos' ? undefined : role }), [debounced, role], {
    watch: ['users', 'employees'],
  });

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserAccountView | null>(null);
  const [resetting, setResetting] = useState<UserAccountView | null>(null);
  const [deleting, setDeleting] = useState<UserAccountView | null>(null);
  const [tempPassword, setTempPassword] = useState<{ name: string; password: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggleActive(u: UserAccountView) {
    try {
      await userService.update(u.id, { active: !u.active });
      toast.success(u.active ? 'Conta bloqueada' : 'Conta desbloqueada', u.employee?.name);
    } catch (err) {
      toast.error('Não foi possível alterar', (err as Error).message);
    }
  }

  async function confirmReset() {
    if (!resetting) return;
    setBusy(true);
    const password = await userService.resetPassword(resetting.id);
    setBusy(false);
    setTempPassword({ name: resetting.employee?.name ?? resetting.email, password });
    setResetting(null);
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await userService.remove(deleting.id, me.employeeId);
      toast.success('Conta excluída', `${deleting.employee?.name} não tem mais acesso ao sistema.`);
    } catch (err) {
      toast.error('Não foi possível excluir', (err as Error).message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  }

  const columns: Column<UserAccountView>[] = [
    {
      key: 'name',
      header: 'Usuário',
      cell: (u) => (
        <div className="min-w-[200px]">
          <PersonCell name={u.employee?.name ?? 'Funcionário removido'} detail={u.employee?.departmentName} src={u.employee?.avatarUrl} />
        </div>
      ),
    },
    { key: 'login', header: 'Login', hideBelow: 'lg', cell: (u) => <span className="text-sm text-ink-2">{u.email}</span> },
    { key: 'role', header: 'Perfil de acesso', cell: (u) => <Badge tone={ROLE_TONE[u.role]}>{ROLE_META[u.role].label}</Badge> },
    {
      key: 'status',
      header: 'Situação',
      cell: (u) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Badge tone={u.active ? 'green' : 'red'} dot>
            {u.active ? 'Ativa' : 'Bloqueada'}
          </Badge>
          {u.mustChangePassword && u.active && <Badge tone="amber">Senha temporária</Badge>}
        </span>
      ),
    },
    {
      key: 'last',
      header: 'Último acesso',
      hideBelow: 'xl',
      cell: (u) => <span className="whitespace-nowrap text-sm text-muted">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'Nunca acessou'}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Ações</span>,
      align: 'right',
      className: 'w-12',
      cell: (u) => (
        <div onClick={(e) => e.stopPropagation()}>
        <Dropdown
          width="w-56"
          trigger={({ toggle, open }) => (
            <IconButton label={`Ações para ${u.employee?.name ?? u.email}`} size="sm" onClick={toggle} aria-expanded={open}>
              <MoreHorizontal className="h-4 w-4" />
            </IconButton>
          )}
          items={[
            { label: 'Editar perfil e login', icon: <Pencil className="h-4 w-4" />, onSelect: () => setEditing(u) },
            { label: 'Redefinir senha', icon: <KeyRound className="h-4 w-4" />, onSelect: () => setResetting(u) },
            {
              label: u.active ? 'Bloquear acesso' : 'Desbloquear acesso',
              icon: u.active ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />,
              onSelect: () => toggleActive(u),
              disabled: u.employeeId === me.employeeId,
            },
            'separator',
            { label: 'Excluir conta', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => setDeleting(u), disabled: u.employeeId === me.employeeId },
          ]}
        />
        </div>
      ),
    },
  ];

  const counts = list.data?.reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] ?? 0) + 1 }), {} as Record<string, number>);

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Contas de acesso ao sistema: login, perfil de acesso e bloqueio. Cada conta pertence a um funcionário cadastrado."
        actions={
          <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>
            Nova conta
          </Button>
        }
      />
      <section className="panel overflow-hidden">
        <Toolbar>
          <SearchInput value={search} onChange={setSearch} placeholder="Nome ou e-mail de login" className="md:w-72" />
          <Segmented
            ariaLabel="Filtrar por perfil"
            value={role}
            onChange={setRole}
            items={[{ value: 'todos', label: 'Todos' }, ...roleOptions.map((o) => ({ value: o.value as RoleFilter, label: o.label }))]}
          />
          {counts && role === 'todos' && (
            <p className="num text-sm text-muted md:ml-auto">
              {counts.admin ?? 0} administradores, {counts.tecnico ?? 0} técnicos, {counts.funcionario ?? 0} funcionários
            </p>
          )}
        </Toolbar>
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : (
          <DataTable
            label="Usuários"
            columns={columns}
            rows={list.data}
            loading={list.loading}
            refreshing={list.refreshing}
            rowKey={(u) => u.id}
            mobileCard={(u) => (
              <div className="flex items-center justify-between gap-3">
                <PersonCell name={u.employee?.name ?? u.email} detail={u.email} />
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={ROLE_TONE[u.role]}>{ROLE_META[u.role].label}</Badge>
                  {!u.active && <Badge tone="red">Bloqueada</Badge>}
                </div>
              </div>
            )}
            onRowClick={(u) => setEditing(u)}
            empty={<EmptyState icon={<UsersRound />} title="Nenhuma conta encontrada" description="Ajuste a pesquisa ou o filtro de perfil." />}
          />
        )}
      </section>

      <CreateUserModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(name, password) => {
          setCreating(false);
          setTempPassword({ name, password });
        }}
      />
      <EditUserModal user={editing} onClose={() => setEditing(null)} isSelf={editing?.employeeId === me.employeeId} />
      <ConfirmDialog
        open={!!resetting}
        onClose={() => setResetting(null)}
        onConfirm={confirmReset}
        loading={busy}
        tone="primary"
        title="Redefinir senha?"
        description={<>Uma senha temporária será gerada para <strong className="font-semibold text-ink">{resetting?.employee?.name}</strong>, que deverá trocá-la no próximo acesso.</>}
        confirmLabel="Gerar senha temporária"
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={busy}
        title="Excluir conta de acesso?"
        description={<>O cadastro de funcionário de <strong className="font-semibold text-ink">{deleting?.employee?.name}</strong> e os chamados continuam; só o login deixa de existir. Para suspender temporariamente, prefira bloquear.</>}
        confirmLabel="Excluir conta"
      />
      <TempPasswordModal data={tempPassword} onClose={() => setTempPassword(null)} />
    </>
  );
}

function CreateUserModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (name: string, password: string) => void }) {
  const toast = useToast();
  const candidates = useAsync(() => userService.employeesWithoutAccount(), [open], { enabled: open });
  const [employeeId, setEmployeeId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('funcionario');
  const [error, setError] = useState<{ employeeId?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setEmployeeId('');
      setEmail('');
      setRole('funcionario');
      setError({});
    }
  }, [open]);

  async function save() {
    setBusy(true);
    try {
      const { user, temporaryPassword } = await userService.create({ employeeId, email, role, active: true });
      toast.success('Conta criada', `${user.employee?.name} já pode entrar no sistema.`);
      onCreated(user.employee?.name ?? email, temporaryPassword);
    } catch (err) {
      const e = err as Error & { field?: string };
      if (e.field === 'email' || e.field === 'employeeId') setError({ [e.field]: e.message });
      else if (!employeeId) setError({ employeeId: 'Selecione o funcionário.' });
      else setError({ email: e.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nova conta de acesso"
      description="Escolha um funcionário cadastrado que ainda não tem login."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save} loading={busy}>
            Criar conta
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Funcionário" required error={error.employeeId} hint={candidates.data?.length === 0 ? 'Todos os funcionários ativos já têm conta.' : undefined}>
          {(id, d) => (
            <Select
              id={id}
              aria-describedby={d}
              value={employeeId}
              invalid={!!error.employeeId}
              placeholder="Selecione"
              options={(candidates.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
              onChange={(e) => {
                setEmployeeId(e.target.value);
                setEmail(candidates.data?.find((c) => c.id === e.target.value)?.email ?? '');
                setError({});
              }}
            />
          )}
        </Field>
        <Field label="E-mail de login" required error={error.email}>
          {(id, d) => <Input id={id} aria-describedby={d} type="email" value={email} invalid={!!error.email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label="Perfil de acesso" required hint={ROLE_META[role].description}>
          {(id, d) => <Select id={id} aria-describedby={d} value={role} onChange={(e) => setRole(e.target.value as UserRole)} options={roleOptions} />}
        </Field>
      </div>
    </Modal>
  );
}

function EditUserModal({ user, onClose, isSelf }: { user: UserAccountView | null; onClose: () => void; isSelf: boolean }) {
  const toast = useToast();
  const [role, setRole] = useState<UserRole>('funcionario');
  const [email, setEmail] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user) {
      setRole(user.role);
      setEmail(user.email);
      setActive(user.active);
    }
  }, [user]);

  async function save() {
    if (!user) return;
    setBusy(true);
    try {
      await userService.update(user.id, { role, email, active });
      toast.success('Conta atualizada', user.employee?.name);
      onClose();
    } catch (err) {
      toast.error('Não foi possível salvar', (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={!!user}
      onClose={onClose}
      title="Editar conta de acesso"
      description={user?.employee?.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={save} loading={busy}>
            Salvar alterações
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="E-mail de login">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Perfil de acesso" hint={isSelf ? 'Você não pode alterar o próprio perfil.' : ROLE_META[role].description}>
          {(id, d) => <Select id={id} aria-describedby={d} disabled={isSelf} value={role} onChange={(e) => setRole(e.target.value as UserRole)} options={roleOptions} />}
        </Field>
        <Switch label="Conta ativa" description="Contas bloqueadas não conseguem entrar no sistema." checked={active} onChange={setActive} disabled={isSelf} />
      </div>
    </Modal>
  );
}

function TempPasswordModal({ data, onClose }: { data: { name: string; password: string } | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Modal open={!!data} onClose={onClose} size="sm" title="Senha temporária gerada" footer={<Button onClick={onClose}>Concluir</Button>}>
      <p className="text-sm text-muted">
        Entregue esta senha a <strong className="font-semibold text-ink">{data?.name}</strong>. No sistema real ela seria enviada por e-mail e trocada no primeiro acesso.
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-md border border-dashed border-line-strong bg-subtle/50 px-4 py-3">
        <code className="num text-lg font-semibold text-ink">{data?.password}</code>
        <Button
          size="sm"
          variant="secondary"
          icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(data?.password ?? '');
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              /* sem área de transferência */
            }
          }}
        >
          {copied ? 'Copiada' : 'Copiar'}
        </Button>
      </div>
    </Modal>
  );
}
