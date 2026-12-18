import { useCallback, useEffect, useState } from 'react';
import { toast } from '@simple-ds/react';

/** Carrega dados assíncronos com estado de loading e recarga. */
export function useData<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loader());
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, reload, setData };
}

export async function acao(fn: () => Promise<unknown>, okMsg?: string) {
  try {
    await fn();
    if (okMsg) toast.success(okMsg);
    return true;
  } catch (e) {
    toast.error((e as Error).message);
    return false;
  }
}

/** Agrupa chamadas seguidas (ex.: eventos em tempo real) em uma só. */
export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms = 600) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const f = (...a: A) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  f.cancel = () => clearTimeout(t);
  return f;
}
