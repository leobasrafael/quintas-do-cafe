import { useMemo, useState } from 'react';
import { Badge, Button, IconButton, Input, Modal, Pill, SearchBar, Select, Switch, Table, Text } from '@simple-ds/react';
import { Painel } from '../../components/Painel';
import { AddRegular, ArrowSwapRegular, EditRegular, HistoryRegular } from '@fluentui/react-icons';
import { Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useNovo } from '../../lib/useNovo';
import { dataHora, num, numStr, qtd, UNIDADES } from '../../lib/format';
import type { Cliente, Insumo, Movimentacao, Unidade } from '../../lib/types';

type Form = { id?: string; nome: string; unidade: Unidade; categoria: string; estoque_minimo: string; estoque_inicial: string; observacoes: string; ativo: boolean };
const vazio: Form = { nome: '', unidade: 'un', categoria: '', estoque_minimo: '0', estoque_inicial: '0', observacoes: '', ativo: true };

export default function Insumos() {
  const { data, loading, reload } = useData(async () => {
    const [ins, cli] = await Promise.all([
      supabase.from('insumos').select('*').order('nome'),
      supabase.from('clientes').select('id, nome').eq('ativo', true).order('nome'),
    ]);
    return { insumos: check(ins) as Insumo[], clientes: check(cli) as Pick<Cliente, 'id' | 'nome'>[] };
  });
  const [busca, setBusca] = useState('');
  const [soBaixo, setSoBaixo] = useState(false);
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [mov, setMov] = useState<Insumo | null>(null);
  const [hist, setHist] = useState<Insumo | null>(null);
  useNovo(() => setForm({ ...vazio }));

  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data?.insumos || []).filter((i) =>
      (mostrarInativos || i.ativo) &&
      (!soBaixo || Number(i.estoque_atual) <= Number(i.estoque_minimo)) &&
      (!q || i.nome.toLowerCase().includes(q) || (i.categoria || '').toLowerCase().includes(q)));
  }, [data, busca, soBaixo, mostrarInativos]);

  const baixos = (data?.insumos || []).filter((i) => i.ativo && Number(i.estoque_atual) <= Number(i.estoque_minimo)).length;

  async function salvar() {
    if (!form) return;
    const minimo = num(form.estoque_minimo || '0');
    if (!form.nome.trim()) throw new Error('Informe o nome do insumo');
    if (Number.isNaN(minimo)) throw new Error('Estoque mínimo inválido');
    const payload = { nome: form.nome.trim(), unidade: form.unidade, categoria: form.categoria.trim() || null, estoque_minimo: minimo, observacoes: form.observacoes.trim() || null, ativo: form.ativo };
    if (form.id) {
      check(await supabase.from('insumos').update(payload).eq('id', form.id));
    } else {
      const novo = check(await supabase.from('insumos').insert(payload).select().single()) as Insumo;
      const inicial = num(form.estoque_inicial || '0');
      if (inicial > 0) check(await supabase.from('movimentacoes').insert({ insumo_id: novo.id, tipo: 'entrada', quantidade: inicial, observacao: 'Estoque inicial' }));
    }
  }

  return (
    <Page title="Estoque de insumos" subtitle={baixos ? `${baixos} insumo(s) no mínimo ou abaixo` : 'Cadastre os insumos e controle as entradas e saídas'}
      actions={<Button label="Novo insumo" iconLeft={<AddRegular />} onClick={() => setForm({ ...vazio })} />}>
      <Table
        bordered
        loading={loading}
        keyField="id"
        header={
          <Table.Header
            title={<SearchBar value={busca} onChange={setBusca} label="Buscar insumo" size="md" />}
            filters={<div className="row">
              <Pill label="Abaixo do mínimo" active={soBaixo} onClick={() => setSoBaixo((v) => !v)} />
              <Pill label="Mostrar inativos" active={mostrarInativos} onClick={() => setMostrarInativos((v) => !v)} />
            </div>}
          />
        }
        columns={[
          { key: 'nome', title: 'Insumo', sortable: (a: any, b: any) => a.nome.localeCompare(b.nome), render: (_, r: any) => (
            <div><div style={{ fontWeight: 600 }}>{r.nome}</div>{r.categoria && <div className="muted small">{r.categoria}</div>}</div>) },
          { key: 'estoque_atual', title: 'Em estoque', align: 'end', sortable: (a: any, b: any) => a.estoque_atual - b.estoque_atual, render: (_, r: any) => (
            <span className={Number(r.estoque_atual) <= Number(r.estoque_minimo) ? 'estoque-baixo' : ''}>{qtd(r.estoque_atual, r.unidade)}</span>) },
          { key: 'estoque_minimo', title: 'Mínimo', align: 'end', render: (_, r: any) => qtd(r.estoque_minimo, r.unidade) },
          { key: 'ativo', title: 'Situação', render: (_, r: any) => r.ativo ? <Badge label="Ativo" variant="success" size="sm" /> : <Badge label="Inativo" size="sm" /> },
          { key: 'acoes', title: '', align: 'end', width: 150, render: (_, r: any) => (
            <div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
              <IconButton icon={<ArrowSwapRegular />} aria-label="Movimentar estoque" variant="neutral" onClick={() => setMov(r)} />
              <IconButton icon={<HistoryRegular />} aria-label="Histórico" variant="neutral" onClick={() => setHist(r)} />
              <IconButton icon={<EditRegular />} aria-label="Editar" variant="neutral" onClick={() => setForm({
                id: r.id, nome: r.nome, unidade: r.unidade, categoria: r.categoria || '', estoque_minimo: numStr(r.estoque_minimo),
                estoque_inicial: '0', observacoes: r.observacoes || '', ativo: r.ativo })} />
            </div>) },
        ]}
        rows={linhas as any}
      />

      {form && (
        <Painel onClose={() => setForm(null)} title={form.id ? 'Editar insumo' : 'Novo insumo'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Insumo salvo')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}>
          <div className="stack">
            <Input label="Nome do insumo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} width="fill" required />
            <Select trigger="input" label="Unidade de medida" width="fill" clearable={false} options={UNIDADES}
              value={form.unidade} onChange={(v) => setForm({ ...form, unidade: (v as Unidade) || 'un' })} />
            <Input label="Categoria (opcional)" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} width="fill" hint="Ex.: Café, Leite, Snacks, Bebidas" />
            <Input label={`Estoque mínimo (${form.unidade})`} value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} width="fill" />
            {!form.id && <Input label={`Estoque inicial (${form.unidade})`} value={form.estoque_inicial} onChange={(e) => setForm({ ...form, estoque_inicial: e.target.value })} width="fill" />}
            <Input type="textbox" label="Observações" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} width="fill" />
            {form.id && <Switch label="Insumo ativo" checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })} />}
          </div>
        </Painel>
      )}

      {mov && <Movimentar insumo={mov} clientes={data?.clientes || []} onClose={() => setMov(null)} onDone={() => { setMov(null); reload(); }} />}
      {hist && <Historico insumo={hist} onClose={() => setHist(null)} />}
    </Page>
  );
}

function Movimentar({ insumo, clientes, onClose, onDone }: { insumo: Insumo; clientes: { id: string; nome: string }[]; onClose: () => void; onDone: () => void }) {
  const [tipo, setTipo] = useState<'entrada' | 'saida' | 'inventario'>('entrada');
  const [valor, setValor] = useState('');
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [obs, setObs] = useState('');

  async function confirmar() {
    const n = num(valor);
    if (Number.isNaN(n) || n < 0 || (tipo !== 'inventario' && n === 0)) throw new Error('Informe uma quantidade válida');
    let registro;
    if (tipo === 'inventario') {
      const delta = n - Number(insumo.estoque_atual);
      if (delta === 0) return;
      registro = { insumo_id: insumo.id, tipo: 'ajuste', quantidade: delta, observacao: obs || `Inventário: saldo corrigido para ${n}` };
    } else {
      registro = { insumo_id: insumo.id, tipo, quantidade: n, cliente_id: tipo === 'saida' ? clienteId : null, observacao: obs || null };
    }
    check(await supabase.from('movimentacoes').insert(registro));
  }

  return (
    <Modal isOpen onClose={onClose} title={`Movimentar: ${insumo.nome}`}
      primaryLabel="Confirmar" onPrimary={async () => { if (await acao(confirmar, 'Estoque atualizado')) onDone(); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <div className="stack">
        <Text as="p" variant="bodyMd">Saldo atual: <strong>{qtd(insumo.estoque_atual, insumo.unidade)}</strong></Text>
        <div className="row">
          <Pill label="Entrada" active={tipo === 'entrada'} onClick={() => setTipo('entrada')} />
          <Pill label="Saída" active={tipo === 'saida'} onClick={() => setTipo('saida')} />
          <Pill label="Inventário" active={tipo === 'inventario'} onClick={() => setTipo('inventario')} />
        </div>
        <Input label={tipo === 'inventario' ? `Saldo contado (${insumo.unidade})` : `Quantidade (${insumo.unidade})`} value={valor} onChange={(e) => setValor(e.target.value)} width="fill" autoFocus />
        {tipo === 'saida' && (
          <Select trigger="input" label="Cliente (opcional)" width="fill" searchable options={clientes.map((c) => ({ label: c.nome, value: c.id }))}
            value={clienteId} onChange={(v) => setClienteId((v as string) || null)} />
        )}
        <Input label="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} width="fill" />
      </div>
    </Modal>
  );
}

function Historico({ insumo, onClose }: { insumo: Insumo; onClose: () => void }) {
  const { data, loading } = useData(async () =>
    check(await supabase.from('movimentacoes').select('*, clientes(nome), profiles:usuario_id(nome)').eq('insumo_id', insumo.id).order('created_at', { ascending: false }).limit(200)) as (Movimentacao & { clientes: { nome: string } | null; profiles: { nome: string } | null })[]);
  return (
    <Painel onClose={onClose} title={`Histórico: ${insumo.nome}`}>
      {loading ? <div className="empty">Carregando…</div> : !data?.length ? <div className="empty">Nenhuma movimentação ainda.</div> : (
        <div>
          {data.map((m) => (
            <div key={m.id} className="item-line">
              <div className="grow">
                <div className="nome">{m.tipo === 'entrada' ? 'Entrada' : m.tipo === 'saida' ? 'Saída' : 'Ajuste'}{m.clientes ? ` · ${m.clientes.nome}` : ''}</div>
                <div className="muted small">{dataHora(m.created_at)}{m.profiles?.nome ? ` · ${m.profiles.nome}` : ''}{m.observacao ? ` · ${m.observacao}` : ''}</div>
              </div>
              <Badge size="sm" variant={m.tipo === 'saida' || (m.tipo === 'ajuste' && m.quantidade < 0) ? 'error' : 'success'}
                label={`${m.tipo === 'saida' ? '−' : m.quantidade < 0 ? '' : '+'}${qtd(m.quantidade, insumo.unidade)}`} />
            </div>
          ))}
        </div>
      )}
    </Painel>
  );
}
