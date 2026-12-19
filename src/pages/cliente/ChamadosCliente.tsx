import { useState } from 'react';
import { Badge, Button, Input, Text } from '@simple-ds/react';
import { Painel } from '../../components/Painel';
import { AlertUrgentRegular } from '@fluentui/react-icons';
import { Empty, Loading, Page } from '../../components/Page';
import { ItensEditor, type ItemEdit } from '../../components/ItensEditor';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { useNovo } from '../../lib/useNovo';
import { num, numStr, qtd, quando, STATUS_CHAMADO } from '../../lib/format';
import type { Insumo } from '../../lib/types';

export default function ChamadosCliente() {
  const { profile } = useAuth();
  const { data, loading, reload } = useData(async () => {
    const [c, ins, cli, pad] = await Promise.all([
      supabase.from('chamados').select('*, chamado_itens(*, insumos(nome, unidade))').eq('cliente_id', profile!.cliente_id!).order('created_at', { ascending: false }).limit(50),
      supabase.from('insumos').select('*').eq('ativo', true).order('nome'),
      supabase.from('clientes').select('nome').eq('id', profile!.cliente_id!).single(),
      supabase.from('cliente_insumos').select('insumo_id, quantidade_padrao').eq('cliente_id', profile!.cliente_id!),
    ]);
    return { chamados: check(c) as any[], insumos: check(ins) as Insumo[], cliente: (check(cli) as { nome: string }).nome, padrao: check(pad) as { insumo_id: string; quantidade_padrao: number }[] };
  });
  const [novo, setNovo] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [itens, setItens] = useState<ItemEdit[]>([]);
  useNovo(() => abrir(), !!data);

  function abrir() {
    setDescricao('');
    // sugere os insumos que o cliente costuma receber (o cliente ajusta)
    setItens((data?.padrao || []).length ? [] : [{ insumo_id: null, quantidade: '' }]);
    setNovo(true);
  }

  async function enviar() {
    const lista = itens.filter((i) => i.insumo_id);
    if (!lista.length && !descricao.trim()) throw new Error('Diga o que está faltando');
    check(await supabase.rpc('abrir_chamado', {
      p_descricao: descricao.trim() || null,
      p_itens: lista.map((i) => ({ insumo_id: i.insumo_id, quantidade: num(i.quantidade) > 0 ? num(i.quantidade) : null })),
    }));
  }

  async function cancelar(id: string) {
    await acao(async () => { check(await supabase.from('chamados').update({ status: 'cancelado' }).eq('id', id)); }, 'Chamado cancelado');
    reload();
  }

  const sugestoes = (data?.padrao || []).filter((p) => !itens.some((i) => i.insumo_id === p.insumo_id));

  const ativos = (data?.chamados || []).filter((c) => c.status === 'aberto' || c.status === 'em_atendimento');
  const anteriores = (data?.chamados || []).filter((c) => c.status === 'resolvido' || c.status === 'cancelado');

  return (
    <Page title={data?.cliente ? `Olá, ${data.cliente}` : 'Chamados'} subtitle="Acompanhe seus pedidos de emergência">
      <div className="cli-hero">
        <div className="cli-hero-icone"><AlertUrgentRegular /></div>
        <div className="grow">
          <b>Faltou algum produto na máquina?</b>
          <p>Abra um chamado e a equipe é avisada na hora.</p>
        </div>
        <Button label="Abrir chamado" size="lg" onClick={abrir} />
      </div>

      {loading && !data ? <Loading /> : !data?.chamados.length ? (
        <Empty>Você ainda não abriu nenhum chamado.</Empty>
      ) : (
        <>
          {ativos.length > 0 && <div className="secao-titulo"><h2>Em andamento</h2></div>}
          <div className="stack">{ativos.map((c) => <CartaoChamado key={c.id} c={c} onCancelar={() => cancelar(c.id)} />)}</div>
          {anteriores.length > 0 && <div className="secao-titulo"><h2>Anteriores</h2></div>}
          <div className="stack">{anteriores.map((c) => <CartaoChamado key={c.id} c={c} />)}</div>
        </>
      )}

      {novo && data && (
        <Painel onClose={() => setNovo(false)} title="Abrir chamado de emergência"
          primaryLabel="Enviar chamado" onPrimary={async () => { if (await acao(enviar, 'Chamado enviado! A equipe foi avisada.')) { setNovo(false); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setNovo(false)}>
          <div className="stack">
            <Text as="p" variant="bodyMd">Selecione os produtos que acabaram ou estão acabando.</Text>
            {sugestoes.length > 0 && (
              <div className="row">
                {sugestoes.map((p) => {
                  const ins = data.insumos.find((i) => i.id === p.insumo_id);
                  return ins ? <Button key={p.insumo_id} variant="pill" label={`+ ${ins.nome}`}
                    onClick={() => setItens([...itens.filter((i) => i.insumo_id), { insumo_id: p.insumo_id, quantidade: numStr(p.quantidade_padrao) }])} /> : null;
                })}
              </div>
            )}
            <ItensEditor itens={itens} onChange={setItens} insumos={data.insumos} rotuloQtd="Qtde (opcional)" />
            <Input type="textbox" label="Descreva o problema (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} width="fill" />
          </div>
        </Painel>
      )}
    </Page>
  );
}

const PASSOS = [
  { status: 'aberto', label: 'Recebido' },
  { status: 'em_atendimento', label: 'A caminho' },
  { status: 'resolvido', label: 'Resolvido' },
];

function CartaoChamado({ c, onCancelar }: { c: any; onCancelar?: () => void }) {
  const st = STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO];
  const passo = PASSOS.findIndex((p) => p.status === c.status);
  const itens: any[] = c.chamado_itens || [];
  const titulo = c.descricao || (itens.length ? `Faltando ${itens.length} produto${itens.length > 1 ? 's' : ''}` : 'Chamado');
  return (
    <div className={`chamado-cli${c.status === 'cancelado' ? ' cancelado' : ''}`}>
      <div className="row-between">
        <span className="muted small">Aberto {quando(c.created_at)}</span>
        <Badge size="sm" variant={st.variant} label={st.label} />
      </div>
      <div className="chamado-cli-titulo">{titulo}</div>
      {itens.length > 0 && (
        <div className="chamado-cli-itens">
          {itens.map((i) => <span key={i.id}>{i.insumos?.nome ?? i.descricao}{i.quantidade ? ` · ${qtd(i.quantidade, i.insumos?.unidade)}` : ''}</span>)}
        </div>
      )}
      {c.status !== 'cancelado' && (
        <ol className="passos" aria-label="Andamento">
          {PASSOS.map((p, k) => <li key={p.status} className={k <= passo ? 'feito' : ''} aria-current={k === passo ? 'step' : undefined}><i />{p.label}</li>)}
        </ol>
      )}
      {c.resposta && <div className="resposta-equipe"><b>Equipe Quintas</b>{c.resposta}</div>}
      {c.status === 'resolvido' && c.resolvido_em && <span className="muted small">Resolvido {quando(c.resolvido_em)}</span>}
      {onCancelar && c.status === 'aberto' && <div><Button variant="link" label="Cancelar chamado" onClick={onCancelar} /></div>}
    </div>
  );
}
