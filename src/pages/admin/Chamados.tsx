import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Input, Pill, Select, Table, Text } from '@simple-ds/react';
import { Painel } from '../../components/Painel';
import { Page } from '../../components/Page';
import { ItensEditor, type ItemEdit } from '../../components/ItensEditor';
import { AddRegular } from '@fluentui/react-icons';
import { ListaForm, type ListaFormData } from '../../components/ListaForm';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { carregaCadastros } from '../../lib/cadastros';
import { useNovo } from '../../lib/useNovo';
import { dataHora, num, numStr, qtd, STATUS_CHAMADO } from '../../lib/format';
import type { Chamado, ChamadoItem, StatusChamado } from '../../lib/types';

type Linha = Chamado & { clientes: { nome: string } | null; profiles: { nome: string } | null; chamado_itens: ChamadoItem[] };

export default function ChamadosAdmin() {
  const nav = useNavigate();
  const { data, loading, reload } = useData(async () => {
    const [c, cad] = await Promise.all([
      supabase.from('chamados').select('*, clientes(nome), profiles:repositor_id(nome), chamado_itens(*)').order('created_at', { ascending: false }).limit(300),
      carregaCadastros(),
    ]);
    return { chamados: check(c) as Linha[], cad };
  });
  const [filtro, setFiltro] = useState<'abertos' | StatusChamado | 'todos'>('abertos');
  const [sel, setSel] = useState<Linha | null>(null);
  const [lista, setLista] = useState<ListaFormData | null>(null);
  const [novo, setNovo] = useState(false);
  useNovo(() => setNovo(true));

  const linhas = useMemo(() => (data?.chamados || []).filter((c) =>
    filtro === 'todos' || (filtro === 'abertos' ? ['aberto', 'em_atendimento'].includes(c.status) : c.status === filtro)), [data, filtro]);
  const insumo = (id: string | null) => data?.cad.insumos.find((i) => i.id === id);

  async function salvar(patch: Partial<Chamado>) {
    if (!sel) return;
    const upd = { ...patch, resolvido_em: patch.status === 'resolvido' ? new Date().toISOString() : patch.status ? null : undefined };
    if (await acao(async () => { check(await supabase.from('chamados').update(upd).eq('id', sel.id)); }, 'Chamado atualizado')) {
      setSel(null); reload();
    }
  }

  function criarLista(c: Linha) {
    setLista({
      titulo: `Emergência ${c.clientes?.nome ?? ''}`.trim(), tipo: 'reposicao', cliente_id: c.cliente_id, repositor_id: c.repositor_id,
      data_prevista: new Date().toLocaleDateString('pt-BR'), observacoes: c.descricao || '', chamado_id: c.id,
      itens: c.chamado_itens.filter((i) => i.insumo_id).map((i) => ({ insumo_id: i.insumo_id, quantidade: numStr(i.quantidade ?? 1) })),
    });
  }

  return (
    <Page title="Chamados de emergência" subtitle="Pedidos urgentes de produtos faltando nos clientes"
      actions={<Button label="Novo chamado" iconLeft={<AddRegular />} onClick={() => setNovo(true)} />}>
      <div className="row" style={{ marginBottom: 16 }}>
        {(['abertos', 'aberto', 'em_atendimento', 'resolvido', 'cancelado', 'todos'] as const).map((s) => (
          <Pill key={s} label={s === 'abertos' ? 'Em aberto' : s === 'todos' ? 'Todos' : STATUS_CHAMADO[s].label} active={filtro === s} onClick={() => setFiltro(s)} />
        ))}
      </div>
      <Table bordered loading={loading} keyField="id" hoverable onRowClick={(r: any) => setSel(r)}
        columns={[
          { key: 'cliente', title: 'Cliente', render: (_, c: any) => <div><div style={{ fontWeight: 600 }}>{c.clientes?.nome}</div><div className="muted small">{dataHora(c.created_at)}</div></div> },
          { key: 'itens', title: 'Pedido', render: (_, c: any) => (
            <div className="small">{c.chamado_itens.map((i: ChamadoItem) => { const ins = insumo(i.insumo_id); return `${ins?.nome ?? i.descricao ?? 'Item'}${i.quantidade ? ' (' + qtd(i.quantidade, ins?.unidade) + ')' : ''}`; }).join(', ') || c.descricao || '—'}</div>) },
          { key: 'repositor', title: 'Colaborador', render: (_, c: any) => c.profiles?.nome || <span className="muted">—</span> },
          { key: 'status', title: 'Status', render: (v) => <Badge size="sm" variant={STATUS_CHAMADO[v as StatusChamado].variant} label={STATUS_CHAMADO[v as StatusChamado].label} /> },
        ]}
        rows={linhas as any}
      />
      {sel && data && <DetalheChamado c={sel} cad={data.cad} onClose={() => setSel(null)} onSalvar={salvar} onCriarLista={() => { criarLista(sel); }} />}
      {novo && data && <NovoChamado cad={data.cad} onClose={() => setNovo(false)} onDone={() => { setNovo(false); reload(); }} />}
      {lista && data && (
        <ListaForm inicial={lista} {...data.cad} onClose={() => setLista(null)}
          onSaved={async (id) => {
            await supabase.from('chamados').update({ status: 'em_atendimento', repositor_id: lista.repositor_id }).eq('id', lista.chamado_id!).eq('status', 'aberto');
            setLista(null); setSel(null); nav(`/listas/${id}`);
          }} />
      )}
    </Page>
  );
}

function DetalheChamado({ c, cad, onClose, onSalvar, onCriarLista }: {
  c: Linha; cad: Awaited<ReturnType<typeof carregaCadastros>>; onClose: () => void; onSalvar: (p: Partial<Chamado>) => void; onCriarLista: () => void;
}) {
  const [repositor, setRepositor] = useState<string | null>(c.repositor_id);
  const [resposta, setResposta] = useState(c.resposta || '');
  const ins = (id: string | null) => cad.insumos.find((i) => i.id === id);
  return (
    <Painel onClose={onClose} title={`Chamado: ${c.clientes?.nome ?? ''}`}
      headerBadgeLabel={STATUS_CHAMADO[c.status].label} headerBadgeVariant={STATUS_CHAMADO[c.status].variant as any}
      primaryLabel={c.status === 'resolvido' ? 'Salvar' : 'Marcar como resolvido'}
      onPrimary={() => onSalvar({ repositor_id: repositor, resposta: resposta || null, status: 'resolvido' })}
      secondaryLabel={c.status === 'aberto' ? 'Em atendimento' : 'Salvar'}
      onSecondary={() => onSalvar({ repositor_id: repositor, resposta: resposta || null, ...(c.status === 'aberto' ? { status: 'em_atendimento' as const } : {}) })}
      tertiaryLabel="Criar lista de reposição" onTertiary={onCriarLista}>
      <div className="stack">
        <Text as="p" variant="bodySm">Aberto em {dataHora(c.created_at)}</Text>
        {c.descricao && <Text as="p" variant="bodyMd">{c.descricao}</Text>}
        <div>
          {c.chamado_itens.map((i) => (
            <div className="item-line" key={i.id}>
              <div className="grow nome">{ins(i.insumo_id)?.nome ?? i.descricao}</div>
              <span className="small">{i.quantidade ? qtd(i.quantidade, ins(i.insumo_id)?.unidade) : ''}</span>
            </div>
          ))}
        </div>
        <Select trigger="input" label="Colaborador responsável" width="fill" searchable options={cad.repositores.map((r) => ({ label: r.nome, value: r.id }))}
          value={repositor} onChange={(v) => setRepositor((v as string) || null)} />
        <Input type="textbox" label="Resposta ao cliente" value={resposta} onChange={(e) => setResposta(e.target.value)} width="fill" hint="O cliente vê esta mensagem no app" />
        {c.status !== 'cancelado' && c.status !== 'resolvido' && <Button variant="link" label="Cancelar chamado" onClick={() => onSalvar({ status: 'cancelado', resposta: resposta || null })} />}
      </div>
    </Painel>
  );
}

function NovoChamado({ cad, onClose, onDone }: { cad: Awaited<ReturnType<typeof carregaCadastros>>; onClose: () => void; onDone: () => void }) {
  const [cliente, setCliente] = useState<string | null>(null);
  const [repositor, setRepositor] = useState<string | null>(null);
  const [itens, setItens] = useState<ItemEdit[]>([{ insumo_id: null, quantidade: '' }]);
  const [descricao, setDescricao] = useState('');
  async function salvar() {
    if (!cliente) throw new Error('Selecione o cliente');
    const lista = itens.filter((i) => i.insumo_id);
    if (!lista.length && !descricao.trim()) throw new Error('Diga o que está faltando');
    const ch = check(await supabase.rpc('abrir_chamado', {
      p_descricao: descricao.trim() || null, p_cliente_id: cliente,
      p_itens: lista.map((i) => ({ insumo_id: i.insumo_id, quantidade: num(i.quantidade) > 0 ? num(i.quantidade) : null })),
    })) as Chamado;
    if (repositor) check(await supabase.from('chamados').update({ repositor_id: repositor, status: 'em_atendimento' }).eq('id', ch.id));
  }
  return (
    <Painel onClose={onClose} title="Novo chamado de emergência"
      primaryLabel="Abrir chamado" onPrimary={async () => { if (await acao(salvar, 'Chamado aberto')) onDone(); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <div className="stack">
        <Select trigger="input" label="Cliente" width="fill" searchable options={cad.clientes.filter((c) => c.ativo).map((c) => ({ label: c.nome, value: c.id }))}
          value={cliente} onChange={(v) => setCliente((v as string) || null)} />
        <Text as="p" variant="bodySm">Produtos que estão faltando:</Text>
        <ItensEditor itens={itens} onChange={setItens} insumos={cad.insumos} rotuloQtd="Qtde (opcional)" />
        <Input type="textbox" label="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} width="fill" />
        <Select trigger="input" label="Colaborador responsável (opcional)" width="fill" searchable options={cad.repositores.map((r) => ({ label: r.nome, value: r.id }))}
          value={repositor} onChange={(v) => setRepositor((v as string) || null)} />
      </div>
    </Painel>
  );
}
