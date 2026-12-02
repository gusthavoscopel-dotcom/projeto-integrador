/**
 * Armazenamento local do navegador: sessão, token e preferências.
 * Também avisa as telas quando um dado muda (invalidate/subscribe).
 */

const PREFIX = 'vertice:v2:';
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

const hasStorage = () => {
  try {
    return typeof localStorage !== 'undefined';
  } catch {
    return false;
  }
};

function emit(name: string) {
  listeners.get(name)?.forEach((fn) => fn());
}

/** Inscreve-se para ser avisado quando uma coleção mudar. Retorna a função de cancelamento. */
export function subscribe(names: string[], fn: Listener): () => void {
  names.forEach((n) => {
    if (!listeners.has(n)) listeners.set(n, new Set());
    listeners.get(n)!.add(fn);
  });
  return () => names.forEach((n) => listeners.get(n)?.delete(fn));
}

export function readValue<T>(name: string, fallback: () => T): T {
  if (hasStorage()) {
    try {
      const raw = localStorage.getItem(PREFIX + name);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      /* valor corrompido: usa o padrão */
    }
  }
  const value = fallback();
  writeValue(name, value, false);
  return value;
}

export function writeValue<T>(name: string, value: T, notify = true) {
  if (hasStorage()) {
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(value));
    } catch {
      /* cota excedida ou armazenamento indisponível: mantém só em memória */
    }
  }
  if (notify) emit(name);
}

/** Avisa as telas que uma coleção mudou no servidor (recarregam via useAsync({ watch })). */
export function invalidate(...names: string[]) {
  names.forEach(emit);
}

/** Apaga todos os dados de demonstração salvos no navegador. */
export function clearAllStorage() {
  if (!hasStorage()) return;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}
