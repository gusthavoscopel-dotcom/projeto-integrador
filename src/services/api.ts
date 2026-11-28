/**
 * Ponto central de acesso a dados.
 *
 * HOJE: os serviços usam `simulate()` para devolver dados mockados com
 * latência artificial, imitando uma API real (estados de carregamento,
 * erros e respostas assíncronas).
 *
 * INTEGRAÇÃO: defina VITE_API_URL no .env e troque, dentro de cada serviço,
 * o corpo das funções por `http<T>('/rota', {...})`. As assinaturas
 * (parâmetros e retornos) já seguem o formato esperado das respostas,
 * então as telas não precisam ser alteradas.
 */

export const API_BASE_URL: string = import.meta.env?.VITE_API_URL ?? '/api';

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

let latency: [number, number] = [220, 620];

/** Permite zerar a latência em testes automatizados. */
export function setSimulatedLatency(min: number, max: number) {
  latency = [min, max];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executa uma operação local como se fosse uma requisição HTTP.
 * Retorna uma cópia profunda para que as telas nunca alterem o "banco" por referência.
 */
export async function simulate<T>(operation: () => T): Promise<T> {
  const [min, max] = latency;
  if (max > 0) await wait(min + Math.random() * (max - min));
  const result = operation();
  return result === undefined ? result : structuredClone(result);
}

/** Token da sessão — hoje mockado; futuramente vindo do login real. */
function authHeader(): Record<string, string> {
  try {
    const token = localStorage.getItem('vertice:token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

/**
 * Cliente HTTP pronto para o back-end. Ainda não é usado pelos serviços.
 * Exemplo: `http<Employee[]>('/employees?search=ana')`
 */
export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeader(), ...init.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.message ?? `Erro ${res.status}`, res.status, body.field);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export function paginate<T>(items: T[], page = 1, pageSize = 10) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    total,
    page: current,
    pageSize,
    totalPages,
  };
}
