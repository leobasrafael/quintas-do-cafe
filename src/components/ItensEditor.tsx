import { IconButton, Input, Select, Button } from '@simple-ds/react';
import { AddRegular, DeleteRegular } from '@fluentui/react-icons';
import type { Insumo } from '../lib/types';

export interface ItemEdit { insumo_id: string | null; quantidade: string }

/** Editor de itens (insumo + quantidade) usado em listas e quantidades padrão do cliente. */
export function ItensEditor({ itens, onChange, insumos, rotuloQtd = 'Qtde', dica }: { itens: ItemEdit[]; onChange: (i: ItemEdit[]) => void; insumos: Insumo[]; rotuloQtd?: string; dica?: (insumoId: string, quantidade: string) => string | undefined }) {
  const usados = new Set(itens.map((i) => i.insumo_id));
  const set = (idx: number, patch: Partial<ItemEdit>) => onChange(itens.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  return (
    <div className="edit-items">
      {itens.map((it, idx) => {
        const ins = insumos.find((i) => i.id === it.insumo_id);
        const texto = it.insumo_id && dica ? dica(it.insumo_id, it.quantidade) : undefined;
        return (
          <div key={idx}>
          <div className="edit-item">
            <Select trigger="input" label="Insumo" width="fill" searchable clearable={false}
              options={insumos.filter((i) => i.ativo && (i.id === it.insumo_id || !usados.has(i.id))).map((i) => ({ label: `${i.nome} (${i.unidade})`, value: i.id }))}
              value={it.insumo_id} onChange={(v) => set(idx, { insumo_id: (v as string) || null })} />
            <Input label={`${rotuloQtd}${ins ? ` (${ins.unidade})` : ''}`} value={it.quantidade} onChange={(e) => set(idx, { quantidade: e.target.value })} width="fill" />
            <IconButton icon={<DeleteRegular />} aria-label="Remover item" variant="neutral" onClick={() => onChange(itens.filter((_, i) => i !== idx))} />
          </div>
          {texto && <div className="item-dica">{texto}</div>}
          </div>
        );
      })}
      <div><Button variant="link" label="Adicionar insumo" iconLeft={<AddRegular />} onClick={() => onChange([...itens, { insumo_id: null, quantidade: '' }])} /></div>
    </div>
  );
}
