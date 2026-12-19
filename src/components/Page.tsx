import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spinner, Text } from '@simple-ds/react';
import { ArrowLeftRegular } from '@fluentui/react-icons';

/**
 * Cabeçalho padrão das telas. `back` mostra a seta de voltar:
 * um caminho ('/listas') ou true para voltar à tela anterior.
 */
export function Page({ title, subtitle, actions, back, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; back?: string | true; children: ReactNode }) {
  const nav = useNavigate();
  const voltar = () => {
    if (back === true) { if (window.history.length > 1) nav(-1); else nav('/'); }
    else if (back) nav(back);
  };
  return (
    <>
      <div className="page-head">
        <div className="page-head-titulo">
          {back && <button type="button" className="page-voltar" aria-label="Voltar" onClick={voltar}><ArrowLeftRegular /></button>}
          <div style={{ minWidth: 0 }}>
            <Text as="h1" variant="titleLg">{title}</Text>
            {subtitle && <p>{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="row">{actions}</div>}
      </div>
      {children}
    </>
  );
}

export const Loading = () => <div className="empty"><Spinner /></div>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
