/**
 * Persistência demonstrativa em localStorage.
 *
 * Cada coleção funciona como uma "tabela" em memória espelhada no navegador.
 * Quando o back-end existir, este arquivo deixa de ser usado: os serviços
 * passam a chamar a API (ver `api.ts`) e nada nas telas precisa mudar.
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

export interface Collection<T extends { id: string }> {
  readonly name: string;
  all(): T[];
  get(id: string): T | undefined;
  insert(item: T): T;
  update(id: string, patch: Partial<T> | ((current: T) => T)): T | undefined;
  remove(id: string): boolean;
  replace(items: T[], notify?: boolean): void;
  reset(): void;
}

export function createCollection<T extends { id: string }>(name: string, seed: () => T[]): Collection<T> {
  let cache: T[] | null = null;

  const read = (): T[] => {
    if (!cache) cache = readValue<T[]>(name, seed);
    return cache;
  };
  const write = (items: T[]) => {
    cache = items;
    writeValue(name, items);
  };

  return {
    name,
    all: () => read(),
    get: (id) => read().find((item) => item.id === id),
    insert(item) {
      write([item, ...read()]);
      return item;
    },
    update(id, patch) {
      let updated: T | undefined;
      write(
        read().map((item) => {
          if (item.id !== id) return item;
          updated = typeof patch === 'function' ? patch(item) : { ...item, ...patch };
          return updated;
        }),
      );
      return updated;
    },
    remove(id) {
      const before = read();
      const after = before.filter((item) => item.id !== id);
      write(after);
      return after.length !== before.length;
    },
    replace(items, notify = true) {
      cache = items;
      writeValue(name, items, notify);
    },
    reset() {
      cache = seed();
      writeValue(name, cache);
    },
  };
}

/** Apaga todos os dados de demonstração salvos no navegador. */
export function clearAllStorage() {
  if (!hasStorage()) return;
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
}