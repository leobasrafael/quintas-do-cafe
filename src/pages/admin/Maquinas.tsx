import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, IconButton, Input, Modal, Pill, Select, Separator, Switch, Table, Text } from '@simple-ds/react';
import { AddRegular, ArrowLeftRegular, DeleteRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import {
  addColuna, bandejas, criaBandeja, GradeCanisters, GradeMolas, juntar, MAX_COLUNAS, novaChave, removeBandeja, removeColuna, separar, totalColunas, type SlotEdit,
} from '../../components/GradeMolas';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useNovo } from '../../lib/useNovo';
import { num, numStr, TIPOS_MAQUINA } from '../../lib/format';
import type { Insumo, MaquinaModelo, MaquinaSlot, TipoMaquina } from '../../lib/types';

type Linha = MaquinaModelo & { maquina_slots: { id: string }[]; cliente_maquinas: { id: string; ativo: boolean }[] };

/** Lista de modelos de máquina. */
export default function Maquinas() {
  const nav = useNavigate();
  const { data, loading } = useData(async () =>
    check(await supabase.from('maquina_modelos').select('*, maquina_slots(id), cliente_maquinas(id, ativo)').order('nome')) as Linha[]);
  useNovo(() => nav('/maquinas/novo'));
  return (
    <Page title="Máquinas" subtitle="Modelos de máquina com a capacidade de cada insumo. Depois, vincule ao cliente no cadastro dele."
      actions={<Button label="Novo modelo" iconLeft={<AddRegular />} onClick={() => nav('/maquinas/novo')} />}>
      <Table bordered loading={loading} keyField="id" hoverable onRowClick={(r: any) => nav(`/maquinas/${r.id}`)}
        columns={[
          { key: 'nome', title: 'Modelo', render: (_, r: any) => <div><div style={{ fontWeight: 600 }}>{r.nome}</div>{r.fabricante && <div className="muted small">{r.fabricante}</div>}</div> },
          { key: 'tipo', title: 'Tipo', render: (v) => <Badge size="sm" variant={v === 'cafe' ? 'scheme-color' : 'neutral'} label={v === 'cafe' ? 'Café' : 'Snacks (molas)'} /> },
          { key: 'slots', title: 'Compartimentos', render: (_, r: any) => `${r.maquina_slots.length} ${r.tipo === 'cafe' ? 'canister(s)' : 'mola(s)'}` },
          { key: 'instaladas', title: 'Instaladas', render: (_, r: any) => r.cliente_maquinas.filter((c: any) => c.ativo).length },
          { key: 'ativo', title: 'Situação', render: (v) => v ? <Badge size="sm" variant="success" label="Ativo" /> : <Badge size="sm" label="Inativo" /> },
        ]}
        rows={(data || []) as any}
      />
      {!loading && !((data || [])).length && <div className="empty">Nenhum modelo cadastrado. Crie um modelo de café ou de snacks (molas).</div>}
    </Page>
  );
}

const CAFE_PADRAO = ['Café', 'Chocolate', 'Chá', 'Cappuccino com canela', 'Café solúvel', 'Leite em pó', 'Açúcar cristal', 'Copo descartável', 'Mexedor'];
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const slotParaEdit = (s: MaquinaSlot): SlotEdit => ({
  id: s.id, key: s.id, bandeja: s.bandeja, coluna: s.coluna, largura: s.largura || 1, posicao: s.posicao, capacidade: Number(s.capacidade), insumo_id: s.insumo_id,
});

/** Cadastro de um modelo: café (canisters por insumo) ou snacks (organizador de molas). */
export function MaquinaModeloPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const novo = id === 'novo';
  const { data, loading } = useData(async () => {
    const [i, m, s] = await Promise.all([
      supabase.from('insumos').select('*').eq('ativo', true).order('nome'),
      novo ? Promise.resolve({ data: null, error: null }) : supabase.from('maquina_modelos').select('*').eq('id', id!).single(),
      novo ? Promise.resolve({ data: [], error: null }) : supabase.from('maquina_slots').select('*').eq('modelo_id', id!).order('ordem'),
    ]);
    return { insumos: check(i) as Insumo[], modelo: check(m as any) as MaquinaModelo | null, slots: check(s as any) as MaquinaSlot[] };
  }, [id]);

  const [f, setF] = useState({ nome: '', fabricante: '', tipo: 'cafe' as TipoMaquina, observacoes: '', ativo: true });
  const [slots, setSlots] = useState<SlotEdit[]>([]);
  const [removidos, setRemovidos] = useState<string[]>([]);
  const [mola, setMola] = useState<string | null>(null);
  const [cap, setCap] = useState('7');

  useEffect(() => {
    if (!data) return;
    if (data.modelo) setF({ nome: data.modelo.nome, fabricante: data.modelo.fabricante || '', tipo: data.modelo.tipo, observacoes: data.modelo.observacoes || '', ativo: data.modelo.ativo });
    setSlots(data.slots.map(slotParaEdit));
  }, [data]);

  // guarda ids removidos para apagar ao salvar
  function trocaSlots(novos: SlotEdit[]) {
    const ids = new Set(novos.map((s) => s.id).filter(Boolean));
    setRemovidos((r) => [...new Set([...r, ...slots.filter((s) => s.id && !ids.has(s.id)).map((s) => s.id!)])]);
    setSlots(novos);
  }

  function trocaTipo(t: TipoMaquina) {
    if (t === f.tipo) return;
    if (slots.length && !confirm('Trocar o tipo apaga os compartimentos já configurados. Continuar?')) return;
    trocaSlots([]);
    setF({ ...f, tipo: t });
  }

  function addBandeja() {
    const b = (bandejas(slots).slice(-1)[0] ?? 0) + 1;
    const c = Math.max(1, Math.round(num(cap) || 7));
    trocaSlots([...slots, ...criaBandeja(b, 8, c)]);
  }

  function addCafePadrao() {
    const ins = data?.insumos || [];
    const existentes = new Set(slots.map((s) => semAcento(s.posicao)));
    const novos = CAFE_PADRAO.filter((n) => !existentes.has(semAcento(n))).map((n) => {
      const achado = ins.find((i) => semAcento(i.nome).includes(semAcento(n.split(' ')[0])));
      return { key: novaChave(), bandeja: null, coluna: null, largura: 1, posicao: n, capacidade: 0, insumo_id: achado?.id ?? null } as SlotEdit;
    });
    trocaSlots([...slots, ...novos]);
  }

  async function salvar() {
    if (!f.nome.trim()) throw new Error('Informe o nome do modelo');
    if (slots.some((s) => !s.posicao.trim())) throw new Error('Todo compartimento precisa de um nome ou número');
    const payload = { nome: f.nome.trim(), fabricante: f.fabricante.trim() || null, tipo: f.tipo, observacoes: f.observacoes.trim() || null, ativo: f.ativo };
    let mid = data?.modelo?.id;
    if (mid) check(await supabase.from('maquina_modelos').update(payload).eq('id', mid));
    else mid = (check(await supabase.from('maquina_modelos').insert(payload).select('id').single()) as { id: string }).id;
    if (removidos.length) check(await supabase.from('maquina_slots').delete().in('id', removidos));
    const ordenados = [...slots].sort((a, b) => ((a.bandeja ?? 0) - (b.bandeja ?? 0)) || ((a.coluna ?? 0) - (b.coluna ?? 0)));
    const linha = (s: SlotEdit, ordem: number) => ({
      modelo_id: mid, posicao: s.posicao.trim(), insumo_id: s.insumo_id, capacidade: s.capacidade || 0, ordem,
      bandeja: s.bandeja, coluna: s.coluna, largura: s.largura,
    });
    const existentes = ordenados.map((s, i) => ({ s, i })).filter(({ s }) => s.id);
    const novos = ordenados.map((s, i) => ({ s, i })).filter(({ s }) => !s.id);
    if (existentes.length) check(await supabase.from('maquina_slots').upsert(existentes.map(({ s, i }) => ({ id: s.id, ...linha(s, i) }))));
    if (novos.length) check(await supabase.from('maquina_slots').insert(novos.map(({ s, i }) => linha(s, i))));
    return mid!;
  }

  const sel = slots.find((s) => s.key === mola) ?? null;
  const setSel = (patch: Partial<SlotEdit>) => sel && setSlots(slots.map((s) => (s.key === sel.key ? { ...s, ...patch } : s)));
  const resumo = useMemo(() => {
    const m = new Map<string, number>();
    slots.forEach((s) => s.insumo_id && m.set(s.insumo_id, (m.get(s.insumo_id) ?? 0) + Number(s.capacidade || 0)));
    return [...m.entries()].map(([iid, c]) => ({ ins: data?.insumos.find((i) => i.id === iid), c })).filter((x) => x.ins);
  }, [slots, data]);

  if (loading && !data) return <Loading />;
  const opcoesInsumo = (data?.insumos || []).map((i) => ({ label: `${i.nome} (${i.unidade})`, value: i.id }));

  return (
    <Page title={novo ? 'Novo modelo de máquina' : f.nome || 'Modelo de máquina'}
      subtitle={f.tipo === 'cafe' ? 'Máquina de café: um canister por insumo, com a capacidade de cada um' : 'Máquina de snacks: organize bandejas e molas como na máquina'}
      actions={<>
        <Button variant="ghost" label="Voltar" iconLeft={<ArrowLeftRegular />} onClick={() => nav('/maquinas')} />
        <Button label="Salvar modelo" onClick={async () => { let mid = ''; if (await acao(async () => { mid = await salvar(); }, 'Modelo salvo')) nav(`/maquinas/${mid}`, { replace: true }); }} />
      </>}>
      <div className="stack">
        <Card bordered>
          <Card.Body>
            <div className="stack">
              <div className="row">
                {TIPOS_MAQUINA.map((t) => <Pill key={t.value} label={t.label} active={f.tipo === t.value} onClick={() => trocaTipo(t.value as TipoMaquina)} />)}
              </div>
              <div className="form-grid">
                <Input label="Nome do modelo" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} width="fill" required hint={f.tipo === 'cafe' ? 'Ex.: Saeco Phedra' : 'Ex.: Mola 6 bandejas'} />
                <Input label="Fabricante (opcional)" value={f.fabricante} onChange={(e) => setF({ ...f, fabricante: e.target.value })} width="fill" />
              </div>
              <Input type="textbox" label="Observações" value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} width="fill" />
              {!novo && <Switch label="Modelo ativo" checked={f.ativo} onChange={(v) => setF({ ...f, ativo: v })} />}
            </div>
          </Card.Body>
        </Card>

        {f.tipo === 'snacks' ? (
          <Card bordered>
            <Card.Header title="Organizador de molas" />
            <Card.Body>
              <div className="stack">
                <Text as="p" variant="bodySm">
                  Cada bandeja é uma linha e cada número é uma coluna. Toque numa mola para mudar o número do display, a capacidade
                  ou juntar com a da direita (mola que ocupa dois números). Use − e + na bandeja para tirar ou pôr números.
                </Text>
                {slots.length > 0 ? (
                  <GradeMolas slots={slots} insumos={data?.insumos || []} selecionada={mola} onClickMola={(s) => setMola(s.key)}
                    editarBandejas={{
                      onAdd: (b) => trocaSlots(addColuna(slots, b)),
                      onRemove: (b) => trocaSlots(removeColuna(slots, b)),
                      onExcluir: (b) => confirm(`Excluir a bandeja ${b}?`) && trocaSlots(removeBandeja(slots, b)),
                    }} />
                ) : <div className="empty">Nenhuma bandeja ainda. Adicione a primeira abaixo.</div>}
                <div className="row">
                  <Input label="Capacidade padrão por mola" value={cap} onChange={(e) => setCap(e.target.value)} />
                  <Button variant="ghost" label="Adicionar bandeja" iconLeft={<AddRegular />} onClick={addBandeja} />
                </div>
              </div>
            </Card.Body>
          </Card>
        ) : (
          <Card bordered>
            <Card.Header title="Canisters" right={<Button variant="link" label="Usar canisters padrão" onClick={addCafePadrao} />} />
            <Card.Body>
              <div className="stack">
                <Text as="p" variant="bodySm">Um canister por insumo, com quanto cabe nele (na unidade do insumo). Isso define a capacidade no cliente e o alerta de 10%.</Text>
                {slots.map((s, idx) => {
                  const ins = data?.insumos.find((i) => i.id === s.insumo_id);
                  return (
                    <div className="edit-item canister-linha" key={s.key}>
                      <Input label="Canister" value={s.posicao} onChange={(e) => setSlots(slots.map((x, i) => (i === idx ? { ...x, posicao: e.target.value } : x)))} width="fill" />
                      <Select trigger="input" label="Insumo" width="fill" searchable options={opcoesInsumo} value={s.insumo_id}
                        onChange={(v) => setSlots(slots.map((x, i) => (i === idx ? { ...x, insumo_id: (v as string) || null } : x)))} />
                      <Input label={`Capacidade${ins ? ` (${ins.unidade})` : ''}`} value={numStr(s.capacidade)}
                        onChange={(e) => setSlots(slots.map((x, i) => (i === idx ? { ...x, capacidade: num(e.target.value) || 0 } : x)))} width="fill" />
                      <IconButton icon={<DeleteRegular />} aria-label="Remover canister" variant="neutral" onClick={() => trocaSlots(slots.filter((_, i) => i !== idx))} />
                    </div>
                  );
                })}
                <div><Button variant="link" label="Adicionar canister" iconLeft={<AddRegular />}
                  onClick={() => setSlots([...slots, { key: novaChave(), bandeja: null, coluna: null, largura: 1, posicao: `Canister ${slots.length + 1}`, capacidade: 0, insumo_id: null }])} /></div>
                {slots.length > 0 && <><Separator /><GradeCanisters slots={slots} insumos={data?.insumos || []} /></>}
              </div>
            </Card.Body>
          </Card>
        )}

        {resumo.length > 0 && (
          <Card bordered>
            <Card.Header title="Capacidade por insumo" />
            <Card.Body>
              <div className="resumo-grid">{resumo.map(({ ins, c }) => (
                <div className="resumo-item" key={ins!.id}><span>{ins!.nome}</span><span>{c.toLocaleString('pt-BR')} {ins!.unidade}</span></div>
              ))}</div>
            </Card.Body>
          </Card>
        )}
      </div>

      {sel && (
        <Modal isOpen onClose={() => setMola(null)} title={`Mola ${sel.posicao}`}
          primaryLabel="Pronto" onPrimary={() => setMola(null)}>
          <div className="stack">
            <Text as="p" variant="bodySm">Bandeja {sel.bandeja} · ocupa {sel.largura} número{sel.largura > 1 ? 's' : ''}</Text>
            <div className="form-grid">
              <Input label="Número no display" value={sel.posicao} onChange={(e) => setSel({ posicao: e.target.value })} width="fill" />
              <Input label="Capacidade (itens)" value={numStr(sel.capacidade)} onChange={(e) => setSel({ capacidade: Math.max(0, Math.round(num(e.target.value) || 0)) })} width="fill" />
            </div>
            <Select trigger="input" label="Produto padrão (opcional)" width="fill" searchable options={opcoesInsumo} value={sel.insumo_id}
              onChange={(v) => setSel({ insumo_id: (v as string) || null })} />
            <Text as="p" variant="bodySm">O produto de cada mola também pode ser trocado em cada máquina instalada no cliente.</Text>
            <div className="row">
              <Button variant="ghost" label="Juntar com a da direita"
                disabled={!slots.some((x) => x.bandeja === sel.bandeja && x.coluna === (sel.coluna ?? 0) + sel.largura)}
                onClick={() => trocaSlots(juntar(slots, sel.key))} />
              <Button variant="ghost" label="Separar em molas de um número" disabled={sel.largura <= 1} onClick={() => trocaSlots(separar(slots, sel.key))} />
            </div>
            {totalColunas(slots, sel.bandeja ?? 1) >= MAX_COLUNAS && <span className="muted small">A bandeja já tem {MAX_COLUNAS} números (0 a 9).</span>}
          </div>
        </Modal>
      )}
    </Page>
  );
}
