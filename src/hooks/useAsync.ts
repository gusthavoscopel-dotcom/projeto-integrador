import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from '@/services/storage';

interface Options {
  /** Coleções que, ao mudar, disparam um novo carregamento (ex.: ['tickets']). */
  watch?: string[];
  enabled?: boolean;
}

export interface AsyncState<T> {
  data: T | undefined;
  /** true apenas no primeiro carregamento (mostra skeleton). */
  loading: boolean;
  /** true em recarregamentos posteriores (mantém os dados na tela). */
  refreshing: boolean;
  error: Error | null;
  reload: () => void;
}

/**
 * Carrega dados de um serviço com estados de carregamento e erro.
 * Funciona igual para dados mockados e para uma API real.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[], { watch = [], enabled = true }: Options = {}): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const requestId = useRef(0);
  const hasData = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(() => {
    const id = ++requestId.current;
    if (hasData.current) setRefreshing(true);
    else setLoading(true);
    setError(null);
    fnRef
      .current()
      .then((result) => {
        if (id !== requestId.current) return; // resposta antiga, descarta
        hasData.current = true;
        setData(result);
      })
      .catch((err: Error) => {
        if (id === requestId.current) setError(err);
      })
      .finally(() => {
        if (id !== requestId.current) return;
        setLoading(false);
        setRefreshing(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (enabled) run();
  }, [run, enabled]);

  const watchKey = watch.join(',');
  useEffect(() => {
    if (!watchKey) return;
    return subscribe(watchKey.split(','), run);
  }, [watchKey, run]);

  return { data, loading, refreshing, error, reload: run };
}
