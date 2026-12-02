import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building, Database, KeyRound, Lock, Monitor, Moon, Palette, RotateCcw, SlidersHorizontal, Sun, UserRound } from 'lucide-react';
import type { CompanyInfo, Permission, Preferences, RolePermissions, UserRole } from '@/types';
import { useAuth, useUser } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { usePreferences } from '@/contexts/PreferencesContext';
import { useAsync } from '@/hooks/useAsync';
import { useForm } from '@/hooks/useForm';
import { usePageTitle } from '@/hooks/useUtils';
import { settingsService, validateCompany } from '@/services/settingsService';
import { employeeService } from '@/services/employeeService';
import { authService } from '@/services/authService';
import { PERMISSION_LABELS } from '@/data/mockUsers';
import { ROLE_META } from '@/utils/meta';
import { maskCnpj, maskPhone } from '@/utils/masks';
import { cn } from '@/utils/cn';
import { Avatar, Badge, Button, Checkbox, ConfirmDialog, Field, Input, PageHeader, Panel, Segmented, Select, Skeleton, Switch } from '@/components/ui';

type Tab = 'perfil' | 'preferencias' | 'aparencia' | 'empresa' | 'permissoes' | 'dados';

const TABS: { value: Tab; label: string; icon: typeof UserRound; admin?: boolean }[] = [
  { value: 'perfil', label: 'Perfil do usuário', icon: UserRound },
  { value: 'preferencias', label: 'Preferências', icon: SlidersHorizontal },
  { value: 'aparencia', label: 'Aparência', icon: Palette },
  { value: 'empresa', label: 'Dados da empresa', icon: Building, admin: true },
  { value: 'permissoes', label: 'Permissões', icon: KeyRound, admin: true },
  { value: 'dados', label: 'Dados de demonstração', icon: Database, admin: true },
];

export default function SettingsPage() {
  usePageTitle('Configurações');
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const admin = can('settings.manage');
  const tabs = TABS.filter((t) => !t.admin || admin);
  const requested = params.get('aba') as Tab;
  const tab = tabs.some((t) => t.value === requested) ? requested : 'perfil';
  const go = (t: Tab) => setParams({ aba: t }, { replace: true });

  return (
    <>
      <PageHeader title="Configurações" description={admin ? 'Sua conta, a empresa e as regras de acesso do sistema.' : 'Sua conta e preferências de uso.'} />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Seções" className="flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map((t) => (
            <button
              key={t.value}
              onClick={() => go(t.value)}
              aria-current={tab === t.value ? 'page' : undefined}
              className={cn(
                'focus-ring flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition',
                tab === t.value ? 'bg-surface text-ink shadow-[0_0_0_1px_rgb(var(--line))]' : 'text-ink-2 hover:bg-subtle hover:text-ink',
              )}
            >
              <t.icon className={cn('h-4 w-4', tab === t.value ? 'text-brand-600' : 'text-muted')} />
              {t.label}
            </button>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          {tab === 'perfil' && <ProfileSection />}
          {tab === 'preferencias' && <PreferencesSection />}
          {tab === 'aparencia' && <AppearanceSection />}
          {tab === 'empresa' && <CompanySection />}
          {tab === 'permissoes' && <PermissionsSection />}
          {tab === 'dados' && <DemoDataSection />}
        </div>
      </div>
    </>
  );
}

function ProfileSection() {
  const user = useUser();
  const toast = useToast();
  const me = useAsync(() => employeeService.getById(user.employeeId), [user.employeeId]);
  const [phone, setPhone] = useState('');
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState<'perfil' | 'senha' | null>(null);
  useEffect(() => {
    if (me.data) setPhone(me.data.phone);
  }, [me.data]);

  const strength = [/.{8,}/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pwd.next)).length;
  const pwdError =
    pwd.next && pwd.next.length < 8 ? 'Use pelo menos 8 caracteres.' : pwd.confirm && pwd.confirm !== pwd.next ? 'As senhas não conferem.' : undefined;

  async function saveProfile() {
    if (!me.data) return;
    setSaving('perfil');
    try {
      const { id, department: _d, ...rest } = me.data;
      await employeeService.update(id, { ...rest, phone });
      toast.success('Perfil atualizado');
    } catch (err) {
      toast.error('Não foi possível salvar', (err as Error).message);
    } finally {
      setSaving(null);
    }
  }

  async function savePassword() {
    if (!pwd.current) return toast.error('Informe a senha atual');
    if (pwdError || !pwd.next) return toast.error('Revise a nova senha', pwdError);
    setSaving('senha');
    try {
      await authService.changePassword(pwd.current, pwd.next);
      setPwd({ current: '', next: '', confirm: '' });
      toast.success('Senha alterada', 'Use a nova senha no próximo acesso.');
    } catch (err) {
      toast.error('Não foi possível alterar a senha', (err as Error).message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <Panel title="Perfil do usuário" description="Informações exibidas para a equipe.">
        {!me.data ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} src={me.data.avatarUrl} size="xl" />
              <div>
                <p className="text-lg font-semibold text-ink">{user.name}</p>
                <p className="text-sm text-muted">
                  {user.title}, {me.data.department?.name}
                </p>
                <Badge tone="blue" className="mt-1.5">
                  {ROLE_META[user.role].label}
                </Badge>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" hint="Alterado pelo RH no cadastro de funcionários.">
                {(id, d) => <Input id={id} aria-describedby={d} value={user.name} disabled />}
              </Field>
              <Field label="E-mail">
                {(id) => <Input id={id} value={user.email} disabled />}
              </Field>
              <Field label="Telefone">
                {(id) => <Input id={id} value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} />}
              </Field>
              <Field label="Cargo">{(id) => <Input id={id} value={me.data!.role} disabled />}</Field>
            </div>
            <div className="flex justify-end">
              <Button onClick={saveProfile} loading={saving === 'perfil'}>
                Salvar perfil
              </Button>
            </div>
          </div>
        )}
      </Panel>
      <Panel title="Alterar senha">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Senha atual">
            {(id) => <Input id={id} type="password" autoComplete="current-password" value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} />}
          </Field>
          <Field label="Nova senha" error={pwd.next && pwd.next.length < 8 ? 'Use pelo menos 8 caracteres.' : undefined}>
            {(id, d) => (
              <Input id={id} aria-describedby={d} type="password" autoComplete="new-password" value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} />
            )}
          </Field>
          <Field label="Confirmar nova senha" error={pwd.confirm && pwd.confirm !== pwd.next ? 'As senhas não conferem.' : undefined}>
            {(id, d) => (
              <Input id={id} aria-describedby={d} type="password" autoComplete="new-password" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} />
            )}
          </Field>
        </div>
        {pwd.next && (
          <div className="mt-3 flex items-center gap-3">
            <div className="flex flex-1 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < strength ? (strength < 3 ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-subtle')} />
              ))}
            </div>
            <span className="text-xs text-muted">{['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte'][strength]}</span>
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" icon={<Lock className="h-4 w-4" />} onClick={savePassword} loading={saving === 'senha'}>
            Alterar senha
          </Button>
        </div>
      </Panel>
    </>
  );
}

function PreferencesSection() {
  const { prefs, update } = usePreferences();
  const toast = useToast();
  const toggle = (key: keyof Preferences, label: string) => (v: boolean) => {
    update({ [key]: v } as Partial<Preferences>);
    toast.info(v ? `${label}: ativado` : `${label}: desativado`);
  };
  return (
    <>
      <Panel title="Notificações" description="Escolha como deseja ser avisado sobre chamados.">
        <div className="divide-y divide-line">
          {[
            { key: 'pushNotifications' as const, label: 'Avisos no sistema', desc: 'Sino do cabeçalho quando um chamado seu for atualizado.' },
            { key: 'emailNotifications' as const, label: 'E-mail', desc: 'Receber atualizações de chamados no e-mail corporativo.' },
            { key: 'weeklySummary' as const, label: 'Resumo semanal', desc: 'Relatório toda segunda-feira com os números da semana.' },
            { key: 'soundOnNewTicket' as const, label: 'Som em novos chamados', desc: 'Tocar um alerta quando um chamado urgente chegar.' },
          ].map((o) => (
            <div key={o.key} className="py-3.5 first:pt-0 last:pb-0">
              <Switch label={o.label} description={o.desc} checked={prefs[o.key] as boolean} onChange={toggle(o.key, o.label)} />
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Listas e formatos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Itens por página" hint="Vale para funcionários, chamados e equipamentos.">
            {(id, d) => (
              <Select
                id={id}
                aria-describedby={d}
                value={String(prefs.pageSize)}
                onChange={(e) => update({ pageSize: Number(e.target.value) })}
                options={[10, 20, 50].map((n) => ({ value: String(n), label: `${n} itens` }))}
              />
            )}
          </Field>
          <Field label="Idioma">
            {(id) => <Select id={id} value="pt-BR" disabled onChange={() => undefined} options={[{ value: 'pt-BR', label: 'Português (Brasil)' }]} />}
          </Field>
        </div>
      </Panel>
    </>
  );
}

function AppearanceSection() {
  const { prefs, update } = usePreferences();
  const themes: { value: Preferences['theme']; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Escuro', icon: Moon },
    { value: 'system', label: 'Igual ao sistema', icon: Monitor },
  ];
  const accents: { value: Preferences['accent']; label: string; color: string }[] = [
    { value: 'azul', label: 'Azul', color: '#2452E6' },
    { value: 'indigo', label: 'Índigo', color: '#4F42DE' },
    { value: 'petroleo', label: 'Petróleo', color: '#0C6E8C' },
  ];
  return (
    <Panel title="Aparência do sistema" description="As mudanças valem na hora e ficam salvas neste navegador.">
      <div className="space-y-7">
        <div>
          <p className="label-text mb-2">Tema</p>
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
            {themes.map((t) => (
              <button
                key={t.value}
                role="radio"
                aria-checked={prefs.theme === t.value}
                onClick={() => update({ theme: t.value })}
                className={cn(
                  'focus-ring overflow-hidden rounded-lg border text-left transition',
                  prefs.theme === t.value ? 'border-brand-500 shadow-ring' : 'border-line hover:border-line-strong',
                )}
              >
                <div className={cn('flex h-20 gap-1.5 p-2.5', t.value === 'dark' ? 'bg-[#09101E]' : t.value === 'light' ? 'bg-[#F5F7FA]' : 'bg-gradient-to-r from-[#F5F7FA] from-50% to-[#09101E] to-50%')}>
                  <span className={cn('w-5 rounded', t.value === 'dark' ? 'bg-[#14223A]' : 'bg-white')} />
                  <span className="flex flex-1 flex-col gap-1.5">
                    <span className={cn('h-2 w-2/3 rounded-sm', t.value === 'dark' ? 'bg-[#2C3D5C]' : 'bg-[#E3E8EF]')} />
                    <span className="h-2 w-1/3 rounded-sm bg-brand-500" />
                  </span>
                </div>
                <span className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-ink">
                  <t.icon className="h-4 w-4 text-muted" />
                  {t.label}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label-text mb-2">Cor de destaque</p>
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {accents.map((a) => (
              <button
                key={a.value}
                role="radio"
                aria-checked={prefs.accent === a.value}
                onClick={() => update({ accent: a.value })}
                className={cn(
                  'focus-ring flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition',
                  prefs.accent === a.value ? 'border-brand-500 bg-brand-50 text-ink' : 'border-line text-ink-2 hover:bg-subtle',
                )}
              >
                <span className="h-4 w-4 rounded-full" style={{ background: a.color }} />
                {a.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="label-text mb-2">Densidade das tabelas</p>
          <Segmented
            ariaLabel="Densidade"
            value={prefs.density}
            onChange={(density) => update({ density })}
            items={[
              { value: 'comfortable', label: 'Confortável' },
              { value: 'compact', label: 'Compacta' },
            ]}
          />
        </div>
      </div>
    </Panel>
  );
}

function CompanySection() {
  const toast = useToast();
  const company = useAsync(() => settingsService.getCompany(), []);
  const form = useForm<CompanyInfo>(
    { legalName: '', tradeName: '', cnpj: '', email: '', phone: '', address: '', city: '' },
    validateCompany,
  );
  useEffect(() => {
    if (company.data) form.reset(company.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company.data]);

  if (!company.data) return <Skeleton className="h-80 rounded-lg" />;
  const f = (key: keyof CompanyInfo, label: string, mask?: (v: string) => string, className?: string) => (
    <Field label={label} required error={form.errorFor(key)} className={className}>
      {(id, d) => (
        <Input
          id={id}
          aria-describedby={d}
          value={form.values[key]}
          invalid={!!form.errorFor(key)}
          onChange={(e) => form.set(key, mask ? mask(e.target.value) : e.target.value)}
          onBlur={() => form.blur(key)}
        />
      )}
    </Field>
  );
  async function save() {
    const ok = await form.submit((v) => settingsService.saveCompany(v), (m) => toast.error('Não foi possível salvar', m));
    if (ok) toast.success('Dados da empresa salvos');
  }
  return (
    <Panel title="Dados da empresa" description="Aparecem em relatórios exportados e nos e-mails do sistema.">
      <div className="grid gap-4 sm:grid-cols-2">
        {f('legalName', 'Razão social', undefined, 'sm:col-span-2')}
        {f('tradeName', 'Nome fantasia')}
        {f('cnpj', 'CNPJ', maskCnpj)}
        {f('email', 'E-mail de contato')}
        {f('phone', 'Telefone', maskPhone)}
        {f('address', 'Endereço')}
        {f('city', 'Cidade')}
      </div>
      <div className="mt-5 flex justify-end">
        <Button onClick={save} loading={form.submitting}>
          Salvar dados da empresa
        </Button>
      </div>
    </Panel>
  );
}

function PermissionsSection() {
  const { permissions, setPermissions } = useAuth();
  const toast = useToast();
  const [draft, setDraft] = useState<RolePermissions>(permissions);
  const [saving, setSaving] = useState(false);
  const roles = Object.keys(ROLE_META) as UserRole[];
  const dirty = JSON.stringify(draft) !== JSON.stringify(permissions);

  async function save() {
    setSaving(true);
    try {
      const saved = await settingsService.savePermissions(draft);
      setPermissions(saved);
      toast.success('Permissões salvas', 'O menu de cada perfil já reflete as mudanças.');
    } catch (err) {
      toast.error('Não foi possível salvar', (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel
      flush
      title="Gerenciamento de permissões"
      description="Defina o que cada perfil de acesso pode fazer. Experimente trocar o perfil no cabeçalho depois de salvar."
    >
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[560px] text-left">
          <thead>
            <tr className="border-b border-line bg-subtle/60 text-xs text-muted">
              <th className="px-5 py-2.5 font-medium">Permissão</th>
              {roles.map((r) => (
                <th key={r} className="px-4 py-2.5 text-center font-medium">
                  {ROLE_META[r].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(Object.keys(PERMISSION_LABELS) as Permission[]).map((p) => (
              <tr key={p}>
                <td className="px-5 py-3">
                  <p className="text-sm font-medium text-ink">{PERMISSION_LABELS[p].label}</p>
                  <p className="text-xs text-muted">{PERMISSION_LABELS[p].description}</p>
                </td>
                {roles.map((r) => {
                  const locked = r === 'admin' && p === 'settings.manage';
                  return (
                    <td key={r} className="px-4 py-3 text-center">
                      <Checkbox
                        label={`${PERMISSION_LABELS[p].label} para ${ROLE_META[r].label}`}
                        checked={draft[r].includes(p)}
                        disabled={locked}
                        onChange={() => setDraft(settingsService.togglePermission(draft, r, p))}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
        <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setDraft(settingsService.resetPermissions())}>
          Restaurar padrão
        </Button>
        <Button onClick={save} loading={saving} disabled={!dirty}>
          Salvar permissões
        </Button>
      </div>
    </Panel>
  );
}

function DemoDataSection() {
  const toast = useToast();
  const { setPermissions } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function reset() {
    setBusy(true);
    await settingsService.resetDemoData();
    setPermissions(await settingsService.getPermissions());
    setBusy(false);
    setOpen(false);
    toast.success('Dados restaurados', 'Funcionários, chamados e equipamentos voltaram ao estado inicial.');
  }
  return (
    <Panel title="Dados de demonstração" description="Os dados fictícios ficam salvos no navegador (localStorage).">
      <p className="text-sm text-ink-2">
        Use antes de uma apresentação para desfazer cadastros, exclusões e chamados criados durante os testes. Nenhum dado real é afetado.
      </p>
      <Button className="mt-4" variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setOpen(true)}>
        Restaurar dados fictícios
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={reset}
        loading={busy}
        title="Restaurar dados de demonstração?"
        description="Tudo o que foi criado, editado ou excluído nesta demonstração será desfeito."
        confirmLabel="Restaurar dados"
      />
    </Panel>
  );
}
