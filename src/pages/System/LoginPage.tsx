import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, ShieldCheck, UserRound, Wrench } from 'lucide-react';
import type { UserRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { DEMO_PASSWORD, mockUsers } from '@/data/mockUsers';
import { usePageTitle } from '@/hooks/useUtils';
import { ROLE_META } from '@/utils/meta';
import { isValidEmail } from '@/utils/validators';
import { Button, Field, Input } from '@/components/ui';
import { Logo } from '@/components/layout/Logo';

const ROLE_ICON = { admin: ShieldCheck, tecnico: Wrench, funcionario: UserRound };

export function LoginPage() {
  usePageTitle('Entrar');
  const { user, login, loginAs } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!isValidEmail(email)) next.email = 'Informe um e-mail válido.';
    if (password.length < 6) next.password = 'A senha tem pelo menos 6 caracteres.';
    setErrors(next);
    if (next.email || next.password) return;
    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setErrors({ form: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  const quick = async (role: UserRole) => {
    setLoading(true);
    try {
      await loginAs(role);
      navigate('/', { replace: true });
    } catch (err) {
      setErrors({ form: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink">Entrar no Vértice</h1>
          <p className="mt-2 text-md text-muted">Use o e-mail corporativo da Aurora Distribuidora.</p>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4">
            {errors.form && (
              <div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {errors.form}
              </div>
            )}
            <Field label="E-mail" error={errors.email}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  type="email"
                  autoComplete="email"
                  placeholder="nome@aurora.com.br"
                  value={email}
                  invalid={!!errors.email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              )}
            </Field>
            <Field label="Senha" error={errors.password}>
              {(id, d) => (
                <Input
                  id={id}
                  aria-describedby={d}
                  type={show ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  invalid={!!errors.password}
                  onChange={(e) => setPassword(e.target.value)}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShow((s) => !s)}
                      className="focus-ring rounded p-0.5 text-faint hover:text-ink"
                      aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                />
              )}
            </Field>
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Entrar
            </Button>
          </form>

          <div className="mt-10">
            <p className="text-sm font-medium text-ink-2">Acesso rápido de demonstração</p>
            <p className="mt-0.5 text-xs text-muted">
              Ou entre com qualquer conta abaixo usando a senha <code className="rounded bg-subtle px-1 py-px font-semibold text-ink-2">{DEMO_PASSWORD}</code>.
            </p>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line">
              {(Object.keys(mockUsers) as UserRole[]).map((role) => {
                const u = mockUsers[role];
                const Icon = ROLE_ICON[role];
                return (
                  <li key={role}>
                    <button
                      onClick={() => quick(role)}
                      className="focus-ring flex w-full items-center gap-3 bg-surface px-3.5 py-3 text-left transition hover:bg-subtle"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-ink">{ROLE_META[role].label}</span>
                        <span className="block truncate text-xs text-muted">
                          {u.name}, {u.email}
                        </span>
                      </span>
                      <span className="text-xs font-medium text-brand-600">Entrar</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <p className="text-xs text-faint">Projeto Integrador de ADS. Ambiente de demonstração com dados fictícios.</p>
      </div>

      <LoginShowcase />
    </div>
  );
}

/** Painel ilustrativo: um chamado percorrendo o fluxo de atendimento. */
function LoginShowcase() {
  const steps = [
    { label: 'Aberto', time: '09:12', text: 'Juliana registrou o chamado', active: false },
    { label: 'Em atendimento', time: '09:20', text: 'Rafael assumiu o atendimento', active: false },
    { label: 'Resolvido', time: '10:05', text: 'Solução aplicada e validada', active: true },
  ];
  return (
    <div className="relative hidden overflow-hidden bg-[#0B1A36] lg:flex lg:flex-col lg:justify-between lg:p-14">
      <svg className="absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden>
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" fill="none" stroke="white" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
      </svg>
      <div className="relative max-w-md">
        <p className="text-2xl font-semibold leading-snug tracking-[-0.02em] text-white">
          Pessoas, equipamentos e chamados de suporte no mesmo lugar.
        </p>
        <p className="mt-3 text-md text-[#9FB0D0]">
          Quem precisa de ajuda abre o chamado em segundos. Quem atende acompanha cada etapa até a solução.
        </p>
      </div>

      <div className="relative ml-auto w-full max-w-md rounded-xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur">
        <div className="flex items-center justify-between">
          <span className="num text-sm font-medium text-[#9FB0D0]">CH-2026-0187</span>
          <span className="rounded-sm bg-emerald-400/15 px-2 py-0.5 text-xs font-medium text-emerald-300">Resolvido</span>
        </div>
        <p className="mt-2 text-lg font-semibold text-white">Impressora do financeiro não aparece na rede</p>
        <ol className="mt-6 space-y-0">
          {steps.map((s, i) => (
            <li key={s.label} className="relative flex gap-4 pb-5 last:pb-0">
              {i < steps.length - 1 && <span className="absolute left-[7px] top-5 h-[calc(100%-12px)] w-px bg-white/15" />}
              <span
                className={
                  s.active
                    ? 'relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-[3px] border-[#6E8FFF] bg-[#0B1A36] ring-4 ring-[#6E8FFF]/20'
                    : 'relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-white/30 bg-[#0B1A36]'
                }
              />
              <div className="flex-1">
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-semibold text-white">{s.label}</p>
                  <p className="num text-xs text-[#7F91B5]">{s.time}</p>
                </div>
                <p className="text-sm text-[#9FB0D0]">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
