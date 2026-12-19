import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, IconButton, Input, Modal, Pill, SearchBar, Select, Table, Text } from '@simple-ds/react';
import { ArrowSwapRegular, ClipboardTaskListLtrRegular, EditRegular, HistoryRegular, PersonArrowRightRegular } from '@fluentui/react-icons';
import { Painel } from '../../components/Painel';
import { Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { dataHora, num, numStr, pct, qtd } from '../../lib/format';
import type { Cliente, ClienteEstoque, EstoqueColaborador, Insumo, Movimentacao, Profile } from '../../lib/types';

type Aba = 'central' | 'colaboradores' | 'clientes';

export async function carregaEstoque() {
  const [i, c, p, ec, ce] = await Promise.all([
    supabase.from('insumos').select('*').order('nome'),
    supabase.from('clientes').select('id, nome, ativo').order('nome'),
    supabase.from('profiles').select('id, nome, email, papel, ativo').eq('papel', 'repositor').order('nome'),
    supabase.from('estoque_colaborador').select('*'),
    supabase.from('v_cliente_estoque').select('*'),
  ]);
  return {
    insumos: check(i) as Insumo[],
    clientes: check(c) as Pick<Cliente, 'id' | 'nome' | 'ativo'>[],
    colaboradores: check(p) as Profile[],
    porColaborador: check(ec) as EstoqueColaborador[],
    noCliente: check(ce) as ClienteEstoque[],
  };
}
type Dados = Awaited<ReturnType<typeof carregaEstoque>>;

export default function Estoque() {
  const [params, setParams] = useSearchParams();
  const aba = (params.get('aba') as Aba) || 'central';
  const setAba = (a: Aba) => { params.set('aba', a); setParams(params, { replace: true }); };
  const { data, loading, reload } = useData(carregaEstoque);
  const alertas = (data?.noCliente || []).filter((c) => c.alerta).length;

  return (
    <Page title="Estoque" subtitle="Saldo no depósito, com cada colaborador e nos clientes">
      <div className="row" style={{ marginBottom: 16 }}>
        <Pill label="Depósito" active={aba === 'central'} onClick={() => setAba('central')} />
        <Pill label="Por colaborador" active={aba === 'colaboradores'} onClick={() => setAba('colaboradores')} />
        <Pill label={alertas ? `Nos clientes (${alertas} alerta${alertas > 1 ? 's' : ''})` : 'Nos clientes'} active={aba === 'clientes'} onClick={() => setAba('clientes')} />
      </div>
      {aba === 'central' && <Central data={data} loading={loading} reload={reload} />}
      {aba === 'colaboradores' && <PorColaborador data={data} loading={loading} reload={reload} />}
      {aba === 'clientes' && <NosClientes data={data} loading={loading} reload={reload} />}
    </Page>
  );
}

interface AbaProps { data: Dados | null; loading: boolean; reload: () => void }

/* ── Depósito ───────────────────────────────────────────── */
function Central({ data, loading, reload }: AbaProps) {
  const [busca, setBusca] = useState('');
  const [soBaixo, setSoBaixo] = useState(false);
  const [mov, setMov] = useState<Insumo | null>(null);
  const [transf, setTransf] = useState<{ insumo?: string; colaborador?: string } | null>(null);
  const [hist, setHist] = useState<Insumo | null>(null);

  const comColab = (id: string) => (data?.porColaborador || []).filter((e) => e.insumo_id === id).reduce((s, e) => s + Number(e.quantidade), 0);
  const noCli = (id: string) => (data?.noCliente || []).filter((e) => e.insumo_id === id).reduce((s, e) => s + Number(e.estoque_estimado), 0);
  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data?.insumos || []).filter((i) => i.ativo && (!soBaixo || Number(i.estoque_atual) <= Number(i.estoque_minimo)) &&
      (!q || i.nome.toLowerCase().includes(q) || (i.categoria || '').toLowerCase().includes(q)));
  }, [data, busca, soBaixo]);

  return (
    <>
      <Table bordered loading={loading} keyField="id"
        header={<Table.Header
          title={<SearchBar value={busca} onChange={setBusca} label="Buscar insumo" size="md" />}
          filters={<div className="row">
            <Pill label="Abaixo do mínimo" active={soBaixo} onClick={() => setSoBaixo((v) => !v)} />
            <Button variant="ghost" size="md" label="Entregar a colaborador" iconLeft={<PersonArrowRightRegular />} onClick={() => setTransf({})} />
          </div>} />}
        columns={[
          { key: 'nome', title: 'Insumo', sortable: (a: any, b: any) => a.nome.localeCompare(b.nome), render: (_, r: any) => (
            <div><div style={{ fontWeight: 600 }}>{r.nome}</div>{r.categoria && <div className="muted small">{r.categoria}</div>}</div>) },
          { key: 'estoque_atual', title: 'No depósito', align: 'end', sortable: (a: any, b: any) => a.estoque_atual - b.estoque_atual, render: (_, r: any) => (
            <span className={Number(r.estoque_atual) <= Number(r.estoque_minimo) ? 'estoque-baixo' : ''}>{qtd(r.estoque_atual, r.unidade)}</span>) },
          { key: 'estoque_minimo', title: 'Mínimo', align: 'end', render: (_, r: any) => qtd(r.estoque_minimo, r.unidade) },
          { key: 'colab', title: 'Com colaboradores', align: 'end', render: (_, r: any) => qtd(comColab(r.id), r.unidade) },
          { key: 'cli', title: 'Nos clientes (estim.)', align: 'end', render: (_, r: any) => qtd(Math.round(noCli(r.id) * 1000) / 1000, r.unidade) },
          { key: 'acoes', title: '', align: 'end', width: 150, render: (_, r: any) => (
            <div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
              <IconButton icon={<ArrowSwapRegular />} aria-label="Entrada, saída ou inventário" variant="neutral" onClick={() => setMov(r)} />
              <IconButton icon={<PersonArrowRightRegular />} aria-label="Entregar a colaborador" variant="neutral" onClick={() => setTransf({ insumo: r.id })} />
              <IconButton icon={<HistoryRegular />} aria-label="Histórico" variant="neutral" onClick={() => setHist(r)} />
            </div>) },
        ]}
        rows={linhas as any}
      />
      {mov && <Movimentar insumo={mov} clientes={data?.clientes || []} onClose={() => setMov(null)} onDone={() => { setMov(null); reload(); }} />}
      {transf && data && <Transferir data={data} inicial={transf} onClose={() => setTransf(null)} onDone={() => { setTransf(null); reload(); }} />}
      {hist && <Historico insumo={hist} onClose={() => setHist(null)} />}
    </>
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
        <Text as="p" variant="bodyMd">No depósito: <strong>{qtd(insumo.estoque_atual, insumo.unidade)}</strong></Text>
        <div className="row">
          <Pill label="Entrada (compra)" active={tipo === 'entrada'} onClick={() => setTipo('entrada')} />
          <Pill label="Saída" active={tipo === 'saida'} onClick={() => setTipo('saida')} />
          <Pill label="Inventário" active={tipo === 'inventario'} onClick={() => setTipo('inventario')} />
        </div>
        <Input label={tipo === 'inventario' ? `Saldo contado (${insumo.unidade})` : `Quantidade (${insumo.unidade})`} value={valor} onChange={(e) => setValor(e.target.value)} width="fill" autoFocus />
        {tipo === 'saida' && (
          <Select trigger="input" label="Enviado para o cliente (opcional)" width="fill" searchable options={clientes.map((c) => ({ label: c.nome, value: c.id }))}
            value={clienteId} onChange={(v) => setClienteId((v as string) || null)} />
        )}
        <Input label="Observação (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} width="fill" />
      </div>
    </Modal>
  );
}

function Transferir({ data, inicial, onClose, onDone }: { data: Dados; inicial: { insumo?: string; colaborador?: string }; onClose: () => void; onDone: () => void }) {
  const [direcao, setDirecao] = useState<'entregar' | 'devolver'>('entregar');
  const [colab, setColab] = useState<string | null>(inicial.colaborador ?? null);
  const [insumoId, setInsumoId] = useState<string | null>(inicial.insumo ?? null);
  const [valor, setValor] = useState('');
  const ins = data.insumos.find((i) => i.id === insumoId);
  const comEle = data.porColaborador.find((e) => e.colaborador_id === colab && e.insumo_id === insumoId)?.quantidade ?? 0;

  async function confirmar() {
    if (!colab || !insumoId) throw new Error('Escolha o colaborador e o insumo');
    const n = num(valor);
    if (!(n > 0)) throw new Error('Informe uma quantidade válida');
    check(await supabase.from('movimentacoes').insert({
      insumo_id: insumoId, tipo: 'transferencia', colaborador_id: colab, quantidade: direcao === 'entregar' ? n : -n,
      observacao: direcao === 'entregar' ? 'Entregue ao colaborador' : 'Devolvido ao depósito',
    }));
  }

  return (
    <Modal isOpen onClose={onClose} title="Estoque do colaborador"
      primaryLabel="Confirmar" onPrimary={async () => { if (await acao(confirmar, 'Estoque atualizado')) onDone(); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <div className="stack">
        <div className="row">
          <Pill label="Entregar ao colaborador" active={direcao === 'entregar'} onClick={() => setDirecao('entregar')} />
          <Pill label="Devolver ao depósito" active={direcao === 'devolver'} onClick={() => setDirecao('devolver')} />
        </div>
        <Select trigger="input" label="Colaborador" width="fill" searchable options={data.colaboradores.filter((c) => c.ativo).map((c) => ({ label: c.nome || c.email || '', value: c.id }))}
          value={colab} onChange={(v) => setColab((v as string) || null)} />
        <Select trigger="input" label="Insumo" width="fill" searchable options={data.insumos.filter((i) => i.ativo).map((i) => ({ label: `${i.nome} (${i.unidade})`, value: i.id }))}
          value={insumoId} onChange={(v) => setInsumoId((v as string) || null)} />
        {ins && <Text as="p" variant="bodySm">No depósito: {qtd(ins.estoque_atual, ins.unidade)}{colab ? ` · Com o colaborador: ${qtd(comEle, ins.unidade)}` : ''}</Text>}
        <Input label={`Quantidade${ins ? ` (${ins.unidade})` : ''}`} value={valor} onChange={(e) => setValor(e.target.value)} width="fill" />
      </div>
    </Modal>
  );
}

function Historico({ insumo, onClose }: { insumo: Insumo; onClose: () => void }) {
  const { data, loading } = useData(async () =>
    check(await supabase.from('movimentacoes').select('*, clientes(nome), profiles:usuario_id(nome), colab:colaborador_id(nome)').eq('insumo_id', insumo.id).order('created_at', { ascending: false }).limit(200)) as (Movimentacao & { clientes: { nome: string } | null; profiles: { nome: string } | null; colab: { nome: string } | null })[]);
  const rotulo = (m: Movimentacao) => m.tipo === 'entrada' ? 'Entrada' : m.tipo === 'saida' ? 'Saída' : m.tipo === 'transferencia' ? (m.quantidade >= 0 ? 'Entregue ao colaborador' : 'Devolvido ao depósito') : 'Ajuste';
  return (
    <Painel onClose={onClose} title={`Histórico: ${insumo.nome}`}>
      {loading ? <div className="empty">Carregando…</div> : !data?.length ? <div className="empty">Nenhuma movimentação ainda.</div> : (
        <div>
          {data.map((m) => (
            <div key={m.id} className="item-line">
              <div className="grow">
                <div className="nome">{rotulo(m)}{m.colab ? ` · ${m.colab.nome}` : ''}{m.clientes ? ` · ${m.clientes.nome}` : ''}</div>
                <div className="muted small">{dataHora(m.created_at)}{m.profiles?.nome ? ` · ${m.profiles.nome}` : ''}{m.observacao ? ` · ${m.observacao}` : ''}</div>
              </div>
              <Badge size="sm" variant={m.tipo === 'transferencia' ? 'neutral' : m.tipo === 'saida' || (m.tipo === 'ajuste' && m.quantidade < 0) ? 'error' : 'success'}
                label={`${m.tipo === 'saida' ? '−' : m.quantidade < 0 ? '' : '+'}${qtd(m.quantidade, insumo.unidade)}`} />
            </div>
          ))}
        </div>
      )}
    </Painel>
  );
}

/* ── Por colaborador ───────────────────────────────────── */
function PorColaborador({ data, loading, reload }: AbaProps) {
  const [sel, setSel] = useState<string | null>(null);
  const [transf, setTransf] = useState<{ insumo?: string; colaborador?: string } | null>(null);
  const colabs = (data?.colaboradores || []).filter((c) => c.ativo);
  const atual = sel ?? colabs[0]?.id ?? null;
  const itens = (data?.porColaborador || []).filter((e) => e.colaborador_id === atual && Number(e.quantidade) !== 0)
    .map((e) => ({ ...e, insumo: data!.insumos.find((i) => i.id === e.insumo_id)! }))
    .filter((e) => e.insumo).sort((a, b) => a.insumo.nome.localeCompare(b.insumo.nome));
  const total = (id: string) => (data?.porColaborador || []).filter((e) => e.colaborador_id === id && Number(e.quantidade) > 0).length;

  if (!loading && !colabs.length) return <div className="empty">Nenhum colaborador ativo. Cadastre em Usuários.</div>;
  return (
    <>
      <div className="row" style={{ marginBottom: 12 }}>
        {colabs.map((c) => <Pill key={c.id} label={`${c.nome || c.email} (${total(c.id)})`} active={atual === c.id} onClick={() => setSel(c.id)} />)}
      </div>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <Text as="p" variant="bodySm">Insumos que o colaborador leva consigo. Nas reposições, sai primeiro daqui e o que faltar sai do depósito.</Text>
        <Button label="Entregar ou devolver" iconLeft={<PersonArrowRightRegular />} onClick={() => setTransf({ colaborador: atual ?? undefined })} />
      </div>
      <Table bordered loading={loading} keyField="insumo_id"
        columns={[
          { key: 'nome', title: 'Insumo', render: (_, r: any) => <span style={{ fontWeight: 600 }}>{r.insumo.nome}</span> },
          { key: 'quantidade', title: 'Com o colaborador', align: 'end', render: (_, r: any) => qtd(r.quantidade, r.insumo.unidade) },
          { key: 'atualizado_em', title: 'Atualizado', render: (v) => dataHora(v as string) },
          { key: 'acoes', title: '', align: 'end', width: 60, render: (_, r: any) => (
            <IconButton icon={<ArrowSwapRegular />} aria-label="Entregar ou devolver" variant="neutral" onClick={() => setTransf({ colaborador: atual ?? undefined, insumo: r.insumo_id })} />) },
        ]}
        rows={itens as any}
      />
      {!loading && !(itens).length && <div className="empty">Este colaborador não está com nenhum insumo.</div>}
      {transf && data && <Transferir data={data} inicial={transf} onClose={() => setTransf(null)} onDone={() => { setTransf(null); reload(); }} />}
    </>
  );
}

/* ── Nos clientes ───────────────────────────────────────── */
const ORIGEM: Record<string, string> = { informado: 'informado', doses: 'por doses', historico: 'pelo histórico' };

function NosClientes({ data, loading, reload }: AbaProps) {
  const nav = useNavigate();
  const [busca, setBusca] = useState('');
  const [soAlerta, setSoAlerta] = useState(false);
  const [cfg, setCfg] = useState<(ClienteEstoque & { insumo: Insumo; cliente: string }) | null>(null);

  const linhas = useMemo(() => {
    if (!data) return [];
    const q = busca.trim().toLowerCase();
    return data.noCliente.map((c) => ({
      ...c, key: c.cliente_id + c.insumo_id,
      insumo: data.insumos.find((i) => i.id === c.insumo_id)!,
      cliente: data.clientes.find((x) => x.id === c.cliente_id)?.nome ?? '',
    })).filter((c) => c.insumo && (!soAlerta || c.atencao) && (!q || (c.cliente + ' ' + c.insumo.nome).toLowerCase().includes(q)))
      .sort((a, b) => (Number(a.percentual ?? 9) - Number(b.percentual ?? 9)) || a.cliente.localeCompare(b.cliente));
  }, [data, busca, soAlerta]);

  return (
    <>
      <Text as="p" variant="bodySm">
        O estoque no cliente é estimado: parte da última contagem ou envio e desconta o consumo por dia. O alerta aparece quando chega a 10% da capacidade das máquinas.
      </Text>
      <div style={{ height: 12 }} />
      <Table bordered loading={loading} keyField="key"
        header={<Table.Header
          title={<SearchBar value={busca} onChange={setBusca} label="Buscar cliente ou insumo" size="md" />}
          filters={<Pill label="Só alertas e atenção" active={soAlerta} onClick={() => setSoAlerta((v) => !v)} />} />}
        columns={[
          { key: 'cliente', title: 'Cliente / insumo', render: (_, r: any) => <div><div style={{ fontWeight: 600 }}>{r.cliente}</div><div className="muted small">{r.insumo.nome}</div></div> },
          { key: 'estoque_estimado', title: 'Estimado', align: 'end', render: (_, r: any) => (
            <div><div>{qtd(r.estoque_estimado, r.insumo.unidade)}</div>{r.capacidade ? <div className="muted small">de {qtd(r.capacidade, r.insumo.unidade)}</div> : <div className="muted small">sem capacidade</div>}</div>) },
          { key: 'percentual', title: 'Nível', render: (_, r: any) => <Nivel c={r} /> },
          { key: 'consumo_dia', title: 'Consumo/dia', align: 'end', render: (_, r: any) => r.consumo_dia ? (
            <div><div>{qtd(Math.round(r.consumo_dia * 1000) / 1000, r.insumo.unidade)}</div><div className="muted small">{ORIGEM[r.consumo_origem] ?? ''}</div></div>) : <span className="muted">—</span> },
          { key: 'dias_restantes', title: 'Dura', align: 'end', render: (v) => v == null ? '—' : `${numStr(Number(v))} dias` },
          { key: 'acoes', title: '', align: 'end', width: 110, render: (_, r: any) => (
            <div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
              <IconButton icon={<ClipboardTaskListLtrRegular />} aria-label="Montar lista de reposição" variant="neutral" onClick={() => nav(`/listas?novo=1&cliente=${r.cliente_id}`)} />
              <IconButton icon={<EditRegular />} aria-label="Contagem e consumo" variant="neutral" onClick={() => setCfg(r)} />
            </div>) },
        ]}
        rows={linhas as any}
      />
      {!loading && !(linhas).length && <div className="empty">Nenhum insumo nos clientes ainda. Vincule máquinas ao cliente ou envie insumos por uma lista de reposição.</div>}
      {cfg && <ConfigCliente c={cfg} onClose={() => setCfg(null)} onDone={() => { setCfg(null); reload(); }} />}
    </>
  );
}

export function Nivel({ c }: { c: Pick<ClienteEstoque, 'percentual' | 'alerta' | 'atencao'> }) {
  if (c.percentual == null) return <span className="muted">—</span>;
  const p = Math.min(1, Number(c.percentual));
  return (
    <div className="nivel">
      <div className="progress"><div style={{ width: `${p * 100}%`, background: c.alerta ? 'var(--color-error-50)' : c.atencao ? 'var(--color-alert-50)' : undefined }} /></div>
      <span className={c.alerta ? 'estoque-baixo small' : 'small'}>{pct(c.percentual)}</span>
    </div>
  );
}

function ConfigCliente({ c, onClose, onDone }: { c: ClienteEstoque & { insumo: Insumo; cliente: string }; onClose: () => void; onDone: () => void }) {
  const u = c.insumo.unidade;
  const [contagem, setContagem] = useState('');
  const [capacidade, setCapacidade] = useState(c.capacidade != null && c.consumo_origem !== undefined ? '' : '');
  const [doses, setDoses] = useState(numStr(c.doses_dia));
  const [consumo, setConsumo] = useState(numStr(c.consumo_informado));
  const [padrao, setPadrao] = useState(numStr(c.quantidade_padrao));
  const opc = (s: string) => { if (!s.trim()) return null; const n = num(s); if (Number.isNaN(n) || n < 0) throw new Error('Valor inválido'); return n; };

  async function salvar() {
    const patch: Record<string, unknown> = {
      cliente_id: c.cliente_id, insumo_id: c.insumo_id,
      doses_dia: opc(doses), consumo_diario: opc(consumo), quantidade_padrao: opc(padrao) ?? 0,
    };
    if (capacidade.trim()) patch.capacidade = opc(capacidade);
    check(await supabase.from('cliente_insumos').upsert(patch, { onConflict: 'cliente_id,insumo_id' }));
    if (contagem.trim()) {
      const n = opc(contagem);
      check(await supabase.rpc('registrar_contagem', { p_cliente_id: c.cliente_id, p_insumo_id: c.insumo_id, p_quantidade: n }));
    }
  }

  return (
    <Painel onClose={onClose} title={`${c.cliente}: ${c.insumo.nome}`}
      primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Salvo')) onDone(); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <div className="stack">
        <Text as="p" variant="bodyMd">Estimado agora: <strong>{qtd(c.estoque_estimado, u)}</strong>{c.capacidade ? ` de ${qtd(c.capacidade, u)} (${pct(c.percentual)})` : ''}</Text>
        <Input label={`Contagem feita agora (${u})`} value={contagem} onChange={(e) => setContagem(e.target.value)} width="fill" hint="Opcional. Substitui a estimativa pelo que foi contado no cliente." />
        <Input label={`Capacidade no cliente (${u})`} value={capacidade} onChange={(e) => setCapacidade(e.target.value)} width="fill"
          hint={c.capacidade ? `Hoje: ${qtd(c.capacidade, u)}. Deixe vazio para usar a capacidade das máquinas.` : 'Deixe vazio para usar a capacidade das máquinas vinculadas.'} />
        <Text as="h3" variant="titleSm">Consumo médio</Text>
        <Text as="p" variant="bodySm">
          Use um dos dois. Sem nenhum, o app calcula pelo histórico de envios{c.consumo_historico ? ` (hoje: ${qtd(Math.round(c.consumo_historico * 1000) / 1000, u)} por dia)` : ''}.
        </Text>
        <Input label="Doses por dia" value={doses} onChange={(e) => setDoses(e.target.value)} width="fill"
          hint={c.insumo.consumo_dose ? `Cada dose usa ${qtd(c.insumo.consumo_dose, u)}${num(doses) > 0 ? `, então ${qtd(Math.round(num(doses) * c.insumo.consumo_dose * 1000) / 1000, u)} por dia` : ''}` : 'Informe o consumo por dose no cadastro do insumo para usar esta opção'} />
        <Input label={`Ou consumo por dia (${u})`} value={consumo} onChange={(e) => setConsumo(e.target.value)} width="fill" hint="Tem prioridade sobre as doses" />
        <Input label={`Quantidade padrão por abastecimento (${u})`} value={padrao} onChange={(e) => setPadrao(e.target.value)} width="fill" />
      </div>
    </Painel>
  );
}
