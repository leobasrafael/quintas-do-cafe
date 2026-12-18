import { useEffect, useState } from 'react';

/** Mesmo corte do Simple-DS (Header vira barra reduzida abaixo de 800px). */
const QUERY = '(max-width: 799px)';

export function useIsMobile() {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const on = () => setMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}
