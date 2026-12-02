/**
 * Cliente HTTP da API (back-end Python em /api).
 * Em desenvolvimento, o Vite encaminha /api para http://localhost:8000 (ver vite.config.ts).
 */
export const API_BASE_URL: string = import.meta.env?.VITE_API_URL ?? '/api';
export const TOKEN_KEY = 'vertice:token';

export class ApiError extends Error {
  status: number;
  field?: string;
  constructor(message: string, status = 400, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

function token(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Monta a query string ignorando valores vazios. */
export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : '';
}

let onUnauthorized: () => void = () => undefined;
/** O AuthContext registra o que fazer quando a sessão expira. */
export const setUnauthorizedHandler = (fn: () => void) => (onUnauthorized = fn);

export async function http<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const t = token();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...rest.headers },
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor. Verifique sua internet.', 0);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/auth/login') onUnauthorized();
    throw new ApiError(body.message ?? `Erro ${res.status}`, res.status, body.field ?? undefined);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
