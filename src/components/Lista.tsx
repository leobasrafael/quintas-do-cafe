import type { ReactNode } from 'react';
import { SearchBar, Spinner } from '@simple-ds/react';
import { ChevronRightRegular } from '@fluentui/react-icons';

/**
 * Lista padrão do app: mesma aparência no celular e no computador.
 * Cada linha tem título, detalhes, etiquetas, um valor à direita e ações.
 */
export function Lista({ children, loading, vazio, count }: { children: ReactNode; loading?: boolean; vazio?: ReactNode; count: number }) {
  if (loading && !count) return <div className="lista"><div className="empty"><Spinner /></div></div>;
  if (!count) return <div className="lista"><div className="empty">{vazio ?? 'Nada por aqui ainda.'}</div></div>;
  return <div className="lista">{children}</div>;
}

export function Linha({ titulo, detalhe, etiquetas, valor, valorDetalhe, valorAlerta, acoes, onClick, inicio, extra }: {
  titulo: ReactNode; detalhe?: ReactNode; etiquetas?: ReactNode; valor?: ReactNode; valorDetalhe?: ReactNode; valorAlerta?: boolean;
  acoes?: ReactNode; onClick?: () => void; inicio?: ReactNode; extra?: ReactNode;
}) {
  const conteudo = (
    <>
      {inicio && <div className="linha-inicio">{inicio}</div>}
      <div className="linha-main">
        <div className="linha-titulo">{titulo}</div>
        {detalhe && <div className="linha-detalhe">{detalhe}</div>}
        {etiquetas && <div className="linha-etiquetas">{etiquetas}</div>}
        {extra}
      </div>
      {(valor != null || valorDetalhe) && (
        <div className="linha-valor">
          {valor != null && <div className={valorAlerta ? 'estoque-baixo' : ''}>{valor}</div>}
          {valorDetalhe && <div className="linha-detalhe">{valorDetalhe}</div>}
        </div>
      )}
    </>
  );
  return (
    <div className={`linha${onClick ? ' clicavel' : ''}`}>
      {onClick ? (
        <button type="button" className="linha-corpo" onClick={onClick}>{conteudo}<ChevronRightRegular className="linha-seta" /></button>
      ) : <div className="linha-corpo">{conteudo}</div>}
      {acoes && <div className="linha-acoes">{acoes}</div>}
    </div>
  );
}

/** Ação de uma linha: ícone + texto curto, sempre visível embaixo do conteúdo. */
export function AcaoLinha({ icone, label, onClick }: { icone: ReactNode; label: string; onClick: () => void }) {
  return <button type="button" className="acao-linha" onClick={(e) => { e.stopPropagation(); onClick(); }}>{icone}<span>{label}</span></button>;
}

/** Busca + filtros em chips que rolam para o lado. */
export function Filtros({ busca, onBusca, rotuloBusca = 'Buscar', children }: { busca?: string; onBusca?: (s: string) => void; rotuloBusca?: string; children?: ReactNode }) {
  return (
    <div className="filtros">
      {onBusca && <SearchBar value={busca ?? ''} onChange={onBusca} label={rotuloBusca} size="md" />}
      {children && <div className="chips">{children}</div>}
    </div>
  );
}

/** Abas de largura total, do mesmo tamanho, com contador opcional. Cabem no celular sem cortar. */
export function Abas<T extends string>({ valor, onChange, abas }: { valor: T; onChange: (v: T) => void; abas: { valor: T; label: string; contador?: number; alerta?: boolean }[] }) {
  return (
    <div className="abas" role="tablist">
      {abas.map((a) => (
        <button key={a.valor} type="button" role="tab" aria-selected={valor === a.valor} className={`aba${valor === a.valor ? ' ativa' : ''}`} onClick={() => onChange(a.valor)}>
          <span>{a.label}</span>
          {!!a.contador && <span className={`aba-contador${a.alerta ? ' alerta' : ''}`}>{a.contador}</span>}
        </button>
      ))}
    </div>
  );
}
