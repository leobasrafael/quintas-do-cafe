import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Button, Input, Modal, Text, toast } from '@simple-ds/react';
import { ArrowLeftRegular, CheckmarkRegular, DismissRegular, ArrowUndoRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import { VisitaControle } from '../../components/VisitaControle';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { data as fmtData, num, numStr, qtd, STATUS_LISTA } from '../../lib/format';
import type { Lista, ListaItem, StatusItem } from '../../lib/types';

type Item = ListaItem & { insumos: { nome: string; unidade: string } };
type Maq = {
  id: string; ativo: boolean;
  maquina_modelos: { nome: string; tipo: string; maquina_slots: { id: string; posicao: string; insumo_id: string | null; capacidade: number; bandeja: number | null; coluna: number | null }[] } | null;
  cliente_maquina_slots: { slot_id: string; insumo_id: string | null; defeito: boolean }[];
};

/** Onde cada insumo vai nas máquinas do cliente (só comodato aparece para o colaborador). */
function ondeVai(maqs: Maq[]) {
  const m = new Map<string, { maquina: string; tipo: string; posicoes: string[]; cap: number }[]>();
  maqs.filter((x) => x.ativo && x.maquina_modelos).forEach((x) => {
    const por = new Map<string, { posicoes: string[]; cap: number }>();
    [...(x.maquina_modelos!.maquina_slots || [])].sort((a, b) => ((a.bandeja ?? 0) - (b.bandeja ?? 0)) || ((a.coluna ?? 0) - (b.coluna ?? 0))).forEach((s) => {
      const o = (x.cliente_maquina_slots || []).find((c) => c.slot_id === s.id);
      const iid = o?.insumo_id ?? s.insumo_id;
      if (!iid || o?.defeito) return;
      const e = por.get(iid) ?? { posicoes: [], cap: 0 };
      e.posicoes.push(s.posicao); e.cap += Number(s.capacidade || 0); por.set(iid, e);
    });
    por.forEach((v, iid) => m.set(iid, [...(m.get(iid) ?? []), { maquina: x.maquina_modelos!.nome, tipo: x.maquina_modelos!.tipo, ...v }]));
  });
  return m;
}

export default function ListaChecklist() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, reload, setData } = useData(async () => {
    const [l, it] = await Promise.all([
      supabase.from('listas').select('*, clientes(nome, endereco, latitude, longitude, cliente_maquinas(id, ativo, maquina_modelos(nome, tipo, maquina_slots(id, posicao, insumo_id, capacidade, bandeja, coluna)), cliente_maquina_slots(slot_id, insumo_id, defeito)))').eq('id', id).single(),
      supabase.from('lista_itens').select('*, insumos(nome, unidade)').eq('lista_id', id),
    ]);
    const itens = (check(it) as Item[]).sort((a, b) => a.insumos.nome.localeCompare(b.insumos.nome));
    return { lista: check(l) as Lista & { clientes: { nome: string; endereco: string | null; latitude: number | null; longitude: number | null; cliente_maquinas?: Maq[] } | null }, itens };
  }, [id]);
  const [falta, setFalta] = useState<Item | null>(null);
  const [ajuste, setAjuste] = useState<Item | null>(null);
  const [concluir, setConcluir] = useState(false);

  if (loading && !data) return <Loading />;
  if (!data) return null;
  const { lista: l, itens } = data;
  const editavel = l.status === 'pendente' || l.status === 'em_andamento';
  const feitos = itens.filter((i) => i.status !== 'pendente').length;
  const faltas = itens.filter((i) => i.status === 'nao_encontrado');
  const onde = ondeVai(l.tipo === 'reposicao' ? l.clientes?.cliente_maquinas || [] : []);

  async function marcar(item: Item, status: StatusItem, extra: Partial<ListaItem> = {}) {
    const patch = { status, observacao: status === 'pendente' ? null : item.observacao, quantidade_atendida: null, ...extra };
    // atualização otimista para o checklist ficar ágil no celular
    setData((d) => d && { ...d, itens: d.itens.map((i) => (i.id === item.id ? { ...i, ...patch } as Item : i)) });
    const ok = await acao(async () => {
      if (l.status === 'pendente') await supabase.rpc('iniciar_lista', { p_lista_id: l.id });
      check(await supabase.from('lista_itens').update(patch).eq('id', item.id));
    });
    if (!ok || l.status === 'pendente') reload();
  }

  async function finalizar() {
    if (await acao(async () => { check(await supabase.rpc('concluir_lista', { p_lista_id: l.id })); }, 'Lista concluída')) {
      setConcluir(false); reload();
    }
  }

  return (
    <Page title={l.titulo}
      subtitle={<>{l.tipo === 'compra' ? 'Compra para o estoque' : 'Reposição'}{l.clientes ? ` · ${l.clientes.nome}` : ''}{l.data_prevista ? ` · Previsão ${fmtData(l.data_prevista)}` : ''}</>}
      back="/">
      <div className="stack">
        <div className="row"><Badge label={STATUS_LISTA[l.status].label} variant={STATUS_LISTA[l.status].variant} />
          {l.clientes?.endereco && <a className="link small" target="_blank" rel="noreferrer"
            href={l.clientes.latitude != null ? `https://www.google.com/maps/dir/?api=1&destination=${l.clientes.latitude},${l.clientes.longitude}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.clientes.endereco)}`}>Como chegar</a>}
          {(l.clientes?.cliente_maquinas || []).filter((m) => m.ativo).map((m) => (
            <Button key={m.id} variant="ghost" size="md" label={`Ver ${m.maquina_modelos?.tipo === 'snacks' ? 'molas' : 'canisters'}: ${m.maquina_modelos?.nome ?? 'máquina'}`} onClick={() => nav(`/maquinas/instalada/${m.id}`)} />
          ))}
        </div>
        {l.observacoes && <Alert variant="info" message={l.observacoes} />}
        {l.cliente_id && l.clientes && editavel && <VisitaControle clienteId={l.cliente_id} clienteNome={l.clientes.nome} listaId={l.id} onChange={reload} />}

        <div className="stack-sm">
          <div className="row-between"><Text as="h2" variant="titleSm">Checklist</Text><span className="muted small">{feitos} de {itens.length}</span></div>
          <div className="progress"><div style={{ width: `${itens.length ? (feitos / itens.length) * 100 : 0}%` }} /></div>
        </div>

        {itens.map((i) => (
          <div key={i.id} className={`check-item ${i.status}`}>
            <div className="row-between">
              <div className="grow">
                <div style={{ fontWeight: 600, fontSize: 17 }}>{i.insumos.nome}</div>
                <div className="muted small">
                  {qtd(i.quantidade, i.insumos.unidade)}
                  {i.status === 'ok' && i.quantidade_atendida != null && Number(i.quantidade_atendida) !== Number(i.quantidade) ? ` · entregue ${qtd(i.quantidade_atendida, i.insumos.unidade)}` : ''}
                  {i.observacao ? ` · “${i.observacao}”` : ''}
                </div>
                {(onde.get(i.insumo_id) || []).map((o) => (
                  <div key={o.maquina} className="vai-em">
                    {o.maquina}: {o.tipo === 'snacks' ? `mola${o.posicoes.length > 1 ? 's' : ''} ${o.posicoes.join(', ')}` : o.posicoes.join(', ')} · cabe {qtd(o.cap, i.insumos.unidade)}
                  </div>
                ))}
              </div>
              {i.status !== 'pendente' && <Badge size="sm" variant={i.status === 'ok' ? 'success' : 'error'} label={i.status === 'ok' ? 'OK' : 'Não encontrado'} />}
            </div>
            {editavel && (i.status === 'pendente' ? (
              <div className="check-actions">
                <Button label="OK" iconLeft={<CheckmarkRegular />} width="fill" onClick={() => marcar(i, 'ok')} />
                <Button label="Não encontrei" variant="ghost" iconLeft={<DismissRegular />} width="fill" onClick={() => setFalta(i)} />
              </div>
            ) : (
              <div className="row" style={{ marginTop: 8 }}>
                <Button variant="link" label="Desfazer" iconLeft={<ArrowUndoRegular />} onClick={() => marcar(i, 'pendente')} />
                {i.status === 'ok' && <Button variant="link" label="Ajustar quantidade" onClick={() => setAjuste(i)} />}
              </div>
            ))}
          </div>
        ))}

        {editavel && (
          <div className="concluir-final">
            <Button label={feitos < itens.length ? `Concluir lista (${itens.length - feitos} pendente${itens.length - feitos > 1 ? 's' : ''})` : 'Concluir lista'}
              width="fill" size="lg" onClick={() => setConcluir(true)} />
          </div>
        )}
      </div>

      {falta && <FaltaModal item={falta} onClose={() => setFalta(null)} onConfirm={async (obs) => { await marcar(falta, 'nao_encontrado', { observacao: obs || null }); setFalta(null); toast.alert('Falta registrada e enviada ao administrador'); }} />}
      {ajuste && <AjusteModal item={ajuste} onClose={() => setAjuste(null)} onConfirm={async (n) => { await marcar(ajuste, 'ok', { quantidade_atendida: n, observacao: ajuste.observacao }); setAjuste(null); }} />}
      {concluir && (
        <Modal isOpen onClose={() => setConcluir(false)} title="Concluir lista" primaryLabel="Concluir" onPrimary={finalizar} secondaryLabel="Voltar" onSecondary={() => setConcluir(false)}>
          <div className="stack">
            {feitos < itens.length && <Alert variant="alert" message={`Ainda há ${itens.length - feitos} item(ns) sem conferir.`} />}
            {faltas.length > 0 && <Text as="p" variant="bodyMd">Itens não encontrados: {faltas.map((f) => f.insumos.nome).join(', ')}.</Text>}
            <Text as="p" variant="bodyMd">Depois de concluída, a lista não pode mais ser alterada por você.{l.cliente_id ? ' Lembre-se de fazer o check-out ao sair do cliente.' : ''}</Text>
          </div>
        </Modal>
      )}
    </Page>
  );
}

function FaltaModal({ item, onClose, onConfirm }: { item: Item; onClose: () => void; onConfirm: (obs: string) => Promise<void> }) {
  const [obs, setObs] = useState('');
  return (
    <Modal isOpen onClose={onClose} title={`Não encontrei: ${item.insumos.nome}`} primaryLabel="Avisar falta" onPrimary={() => onConfirm(obs)} secondaryLabel="Voltar" onSecondary={onClose}>
      <Input type="textbox" label="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} width="fill" hint="Ex.: em falta no fornecedor, só tinha outra marca" />
    </Modal>
  );
}

function AjusteModal({ item, onClose, onConfirm }: { item: Item; onClose: () => void; onConfirm: (n: number) => Promise<void> }) {
  const [v, setV] = useState(numStr(item.quantidade_atendida ?? item.quantidade));
  return (
    <Modal isOpen onClose={onClose} title={item.insumos.nome} primaryLabel="Salvar"
      onPrimary={async () => { const n = num(v); if (!(n > 0)) { toast.error('Quantidade inválida'); return; } await onConfirm(n); }}
      secondaryLabel="Voltar" onSecondary={onClose}>
      <div className="stack">
        <Text as="p" variant="bodyMd">Pedido: {qtd(item.quantidade, item.insumos.unidade)}</Text>
        <Input label={`Quantidade entregue (${item.insumos.unidade})`} value={v} onChange={(e) => setV(e.target.value)} width="fill" autoFocus />
      </div>
    </Modal>
  );
}
