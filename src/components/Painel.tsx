import { useState, type ReactNode } from 'react';
import { Badge, BottomSheet, Button, Drawer } from '@simple-ds/react';
import { useIsMobile } from '../lib/useIsMobile';

type Acao = () => void | Promise<void>;

export interface PainelProps {
  isOpen?: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  primaryLabel?: string;
  onPrimary?: Acao;
  secondaryLabel?: string;
  onSecondary?: Acao;
  tertiaryLabel?: string;
  onTertiary?: Acao;
  headerBadgeLabel?: string;
  headerBadgeVariant?: any;
}

/** Painel de edição: Drawer lateral no computador, BottomSheet no celular. */
export function Painel(p: PainelProps) {
  const mobile = useIsMobile();
  const [ocupado, setOcupado] = useState<null | 'p' | 's' | 't'>(null);
  const rodar = (qual: 'p' | 's' | 't', fn?: Acao) => async () => {
    if (!fn) return;
    setOcupado(qual);
    try { await fn(); } finally { setOcupado(null); }
  };

  if (!mobile) {
    return (
      <Drawer isOpen={p.isOpen ?? true} onClose={p.onClose} title={p.title}
        headerBadgeLabel={p.headerBadgeLabel} headerBadgeVariant={p.headerBadgeVariant}
        primaryLabel={p.primaryLabel} onPrimary={p.onPrimary}
        secondaryLabel={p.secondaryLabel} onSecondary={p.onSecondary}
        tertiaryLabel={p.tertiaryLabel} onTertiary={p.onTertiary}>
        {p.children}
      </Drawer>
    );
  }

  const temRodape = p.primaryLabel || p.secondaryLabel || p.tertiaryLabel;
  return (
    <BottomSheet isOpen={p.isOpen ?? true} onClose={p.onClose} title={p.title} closeLabel="Fechar"
      footer={temRodape ? (
        <div className="painel-footer">
          {p.primaryLabel && <Button label={p.primaryLabel} width="fill" isLoading={ocupado === 'p'} onClick={rodar('p', p.onPrimary)} />}
          {p.secondaryLabel && <Button label={p.secondaryLabel} variant="ghost" width="fill" isLoading={ocupado === 's'} onClick={rodar('s', p.onSecondary)} />}
          {p.tertiaryLabel && <Button label={p.tertiaryLabel} variant="link" width="fill" isLoading={ocupado === 't'} onClick={rodar('t', p.onTertiary)} />}
        </div>
      ) : undefined}>
      <div className="painel-body">
        {p.headerBadgeLabel && <div style={{ marginBottom: 12 }}><Badge label={p.headerBadgeLabel} variant={p.headerBadgeVariant} size="sm" /></div>}
        {p.children}
      </div>
    </BottomSheet>
  );
}
