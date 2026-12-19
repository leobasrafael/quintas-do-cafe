import type { Insumo } from '../lib/types';

/** Uma mola (ou canister) em edição. */
export interface SlotEdit {
  id?: string; key: string; bandeja: number | null; coluna: number | null; largura: number;
  posicao: string; capacidade: number; insumo_id: string | null;
}

const CORES = ['#f7e36b', '#f2d6d6', '#bfdde8', '#d6e3c4', '#e2dccb', '#f5c79a', '#d9cdea', '#c9e6dd', '#f0d0b4', '#d0d8e8'];
export const corBandeja = (b: number) => CORES[(b - 1) % CORES.length];
export const MAX_COLUNAS = 10;
let seq = 0;
export const novaChave = () => `n${Date.now()}${seq++}`;

/** Número digitado no display: bandeja + coluna (ex.: bandeja 3, coluna 4 = 34). */
export const codigo = (b: number, c: number) => `${b}${c}`;

export const totalColunas = (slots: SlotEdit[], b: number) =>
  slots.filter((s) => s.bandeja === b).reduce((t, s) => Math.max(t, (s.coluna ?? 0) + s.largura), 0);

export const bandejas = (slots: SlotEdit[]) =>
  [...new Set(slots.map((s) => s.bandeja ?? 1))].sort((a, b) => a - b);

/** Cria uma bandeja com N molas de um número cada. */
export function criaBandeja(b: number, colunas: number, capacidade: number): SlotEdit[] {
  return Array.from({ length: colunas }, (_, c) => ({ key: novaChave(), bandeja: b, coluna: c, largura: 1, posicao: codigo(b, c), capacidade, insumo_id: null }));
}

export function addColuna(slots: SlotEdit[], b: number): SlotEdit[] {
  const t = totalColunas(slots, b);
  if (t >= MAX_COLUNAS) return slots;
  const ult = slots.filter((s) => s.bandeja === b).sort((x, y) => (y.coluna ?? 0) - (x.coluna ?? 0))[0];
  return [...slots, { key: novaChave(), bandeja: b, coluna: t, largura: 1, posicao: codigo(b, t), capacidade: ult?.capacidade ?? 7, insumo_id: null }];
}

export function removeColuna(slots: SlotEdit[], b: number): SlotEdit[] {
  const ult = slots.filter((s) => s.bandeja === b).sort((x, y) => (y.coluna ?? 0) - (x.coluna ?? 0))[0];
  if (!ult || totalColunas(slots, b) <= 1) return slots;
  if (ult.largura > 1) return slots.map((s) => (s === ult ? { ...s, largura: s.largura - 1 } : s));
  return slots.filter((s) => s !== ult);
}

export function removeBandeja(slots: SlotEdit[], b: number): SlotEdit[] {
  // remove e renumera as bandejas de baixo, mantendo os códigos coerentes
  return slots.filter((s) => s.bandeja !== b).map((s) => {
    if ((s.bandeja ?? 0) < b) return s;
    const nb = (s.bandeja ?? 0) - 1;
    const auto = s.posicao === codigo(s.bandeja!, (s.coluna ?? 0) + s.largura - 1) || s.posicao === codigo(s.bandeja!, s.coluna ?? 0);
    return { ...s, bandeja: nb, posicao: auto ? codigo(nb, (s.coluna ?? 0) + s.largura - 1) : s.posicao };
  });
}

/** Junta a mola com a da direita: passa a ocupar os dois números. */
export function juntar(slots: SlotEdit[], key: string): SlotEdit[] {
  const s = slots.find((x) => x.key === key);
  if (!s) return slots;
  const prox = slots.find((x) => x.bandeja === s.bandeja && x.coluna === (s.coluna ?? 0) + s.largura);
  if (!prox) return slots;
  return slots.filter((x) => x !== prox).map((x) => (x === s ? {
    ...x, largura: x.largura + prox.largura, posicao: prox.posicao,
    capacidade: x.capacidade, insumo_id: x.insumo_id ?? prox.insumo_id,
  } : x));
}

/** Separa uma mola larga em molas de um número cada. */
export function separar(slots: SlotEdit[], key: string): SlotEdit[] {
  const s = slots.find((x) => x.key === key);
  if (!s || s.largura <= 1) return slots;
  const b = s.bandeja ?? 1, c0 = s.coluna ?? 0;
  const novas: SlotEdit[] = Array.from({ length: s.largura }, (_, i) => ({
    key: i === 0 ? s.key : novaChave(), id: i === 0 ? s.id : undefined, bandeja: b, coluna: c0 + i, largura: 1,
    posicao: codigo(b, c0 + i), capacidade: s.capacidade, insumo_id: i === 0 ? s.insumo_id : null,
  }));
  return [...slots.filter((x) => x !== s), ...novas];
}

export interface Visual { insumo_id: string | null; defeito?: boolean }

/**
 * Organizador visual de máquina de molas: bandejas (linhas) x números (colunas).
 * Mostra o número digitado no display (cinza), a capacidade (no alto) e o produto.
 */
export function GradeMolas({ slots, insumos, visual, selecionada, onClickMola, editarBandejas }: {
  slots: SlotEdit[];
  insumos: Insumo[];
  /** produto/defeito na máquina instalada (por chave do slot) */
  visual?: Record<string, Visual>;
  selecionada?: string | null;
  onClickMola?: (s: SlotEdit) => void;
  editarBandejas?: { onAdd: (b: number) => void; onRemove: (b: number) => void; onExcluir: (b: number) => void };
}) {
  const nomeDe = (id: string | null) => insumos.find((i) => i.id === id)?.nome ?? null;
  return (
    <div>
      <div className="grade">
        {bandejas(slots).map((b) => {
          const daBandeja = slots.filter((s) => (s.bandeja ?? 1) === b).sort((x, y) => (x.coluna ?? 0) - (y.coluna ?? 0));
          const total = totalColunas(slots, b);
          return (
            <div className="bandeja" key={b}>
              <div className="bandeja-topo" style={{ borderColor: corBandeja(b) }}>
                <span className="bandeja-nome" style={{ background: corBandeja(b) }}>Bandeja {b}</span>
                <small className="muted">{daBandeja.length} mola{daBandeja.length === 1 ? '' : 's'} · {total} número{total === 1 ? '' : 's'}</small>
                {editarBandejas && (
                  <div className="bandeja-acoes">
                    <button type="button" aria-label={`Tirar um número da bandeja ${b}`} onClick={() => editarBandejas.onRemove(b)}>− número</button>
                    <button type="button" aria-label={`Pôr mais um número na bandeja ${b}`} onClick={() => editarBandejas.onAdd(b)}>+ número</button>
                    <button type="button" className="perigo" aria-label={`Excluir bandeja ${b}`} onClick={() => editarBandejas.onExcluir(b)}>Excluir</button>
                  </div>
                )}
              </div>
              <div className="molas-rolagem"><div className="molas" style={{ gridTemplateColumns: `repeat(${Math.max(total, 1)}, minmax(64px, 1fr))` }}>
                {daBandeja.map((s) => {
                  const v = visual?.[s.key];
                  const prod = nomeDe(v ? v.insumo_id ?? s.insumo_id : s.insumo_id);
                  const defeito = !!v?.defeito;
                  const cls = ['mola', defeito ? 'defeito' : '', !prod ? 'sem-produto' : '', selecionada === s.key ? 'selecionada' : ''].join(' ');
                  return (
                    <button type="button" key={s.key} className={cls} style={{ gridColumn: `${(s.coluna ?? 0) + 1} / span ${s.largura}` }}
                      disabled={!onClickMola} onClick={() => onClickMola?.(s)}
                      aria-label={`Mola ${s.posicao}${prod ? `, ${prod}` : ''}, capacidade ${s.capacidade}${defeito ? ', com defeito' : ''}`}>
                      <span className="mola-cap">{Number(s.capacidade)}</span>
                      <span className={`mola-nome${prod || defeito ? '' : ' vazio'}`}>{defeito ? 'Defeito' : prod ?? 'Sem produto'}</span>
                      <span className="mola-rodape"><span className="mola-codigo">{s.posicao}</span><span className="mola-faixa" /></span>
                    </button>
                  );
                })}
              </div></div>
            </div>
          );
        })}
      </div>
      <div className="grade-legenda">
        <span><i style={{ background: '#7a7a7a' }} /> Número digitado no display</span>
        <span><b>7</b> Capacidade da mola (itens)</span>
        <span><i style={{ background: '#fff4b8', border: '1px solid #e0c200' }} /> Mola com defeito</span>
        <span className="so-celular">↔ Arraste a bandeja para o lado para ver todas as molas</span>
      </div>
    </div>
  );
}

/** Canisters de máquina de café. */
export function GradeCanisters({ slots, insumos, visual, onClick }: { slots: SlotEdit[]; insumos: Insumo[]; visual?: Record<string, Visual>; onClick?: (s: SlotEdit) => void }) {
  return (
    <div className="canisters">
      {slots.map((s) => {
        const ins = insumos.find((i) => i.id === (visual?.[s.key]?.insumo_id ?? s.insumo_id));
        return (
          <button type="button" className="canister" key={s.key} disabled={!onClick} onClick={() => onClick?.(s)}>
            <span className="pos">{s.posicao}</span>
            <span className="prod">{ins?.nome ?? <span className="muted">Sem insumo</span>}</span>
            <span className="small muted">Capacidade: {Number(s.capacidade).toLocaleString('pt-BR')} {ins?.unidade ?? ''}</span>
          </button>
        );
      })}
    </div>
  );
}
