import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Abre o formulário de "novo" quando a página é aberta pelo botão + do menu (?novo=1). */
export function useNovo(abrir: () => void, pronto = true) {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (!pronto || !params.get('novo')) return;
    abrir();
    params.delete('novo');
    setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, pronto]);
}
