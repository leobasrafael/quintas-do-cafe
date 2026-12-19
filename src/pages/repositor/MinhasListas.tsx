import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Badge, Card, Pill, Text } from '@simple-ds/react';
import { Empty, Loading, Page } from '../../components/Page';
import { useVisitaAberta } from '../../components/VisitaControle';
import { check, supabase } from '../../lib/supabase';
import { debounce, useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { data as fmtData, dataHora, STATUS_LISTA } from '../../lib/format';
import type { Lista } from '../../lib/types';

type Linha = Lista & { clientes: { nome: string; endereco: string | null; cliente_maquinas: { id: string; ativo: boolean; maquina_modelos: { nome: string; tipo: string } | null }[] } | null; lista_itens: { status: string }[] };

export default function MinhasListas() {
  const nav = useNavigate();
  const { profile } = useAuth();
  const { visita } = useVisitaAberta();
  const { data, loading, reload } = useData(async () => check(await supabase.from('listas')
    .select('*, clientes(nome, endereco, cliente_maquinas(id, ativo, maquina_modelos(nome, tipo))), lista_itens(status)').eq('repositor_id', profile!.id)
    .in('status', ['pendente', 'em_andamento', 'concluida']).order('data_prevista', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false }).limit(60)) as Linha[]);

  useEffect(() => {
    const r = debounce(() => reload());
    const canal = supabase.channel('minhas-listas')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'listas', filter: `repositor_id=eq.${profile!.id}` }, r)
      .subscribe();
    return () => { r.cancel(); supabase.removeChannel(canal); };
  }, [reload, profile?.id]);

  const [params, setParams] = useSearchParams();
  const tipo = (params.get('tipo') as 'reposicao' | 'compra') || 'reposicao';
  const doTipo = (data || []).filter((l) => l.tipo === tipo);
  const abertas = doTipo.filter((l) => l.status !== 'concluida');
  const concluidas = doTipo.filter((l) => l.status === 'concluida').slice(0, 10);
  const nAbertas = (t: string) => (data || []).filter((l) => l.tipo === t && l.status !== 'concluida').length;

  const card = (l: Linha) => {
    const total = l.lista_itens.length, feitos = l.lista_itens.filter((i) => i.status !== 'pendente').length;
    return (
      <Card key={l.id} bordered hoverable onClick={() => nav(`/lista/${l.id}`)}>
        <Card.Header title={l.titulo} subtitle={l.clientes ? `${l.clientes.nome}${l.clientes.endereco ? ' · ' + l.clientes.endereco : ''}` : l.tipo === 'compra' ? 'Compra para o estoque' : undefined}
          right={<Badge size="sm" variant={STATUS_LISTA[l.status].variant} label={STATUS_LISTA[l.status].label} />} />
        <Card.Body>
          <div className="stack-sm">
            {l.tipo === 'reposicao' && (l.clientes?.cliente_maquinas || []).some((m) => m.ativo) && (
              <div className="row" style={{ gap: 6 }}>
                {(l.clientes?.cliente_maquinas || []).filter((m) => m.ativo).map((m) => (
                  <Badge key={m.id} size="sm" variant="neutral" label={`${m.maquina_modelos?.tipo === 'snacks' ? 'Snacks' : 'Café'}: ${m.maquina_modelos?.nome ?? 'máquina'}`} />
                ))}
              </div>
            )}
            <div className="progress"><div style={{ width: `${total ? (feitos / total) * 100 : 0}%` }} /></div>
            <span className="muted small">{feitos} de {total} itens conferidos{l.data_prevista ? ` · Previsão ${fmtData(l.data_prevista)}` : ''}{l.concluida_em ? ` · Concluída ${dataHora(l.concluida_em)}` : ''}</span>
          </div>
        </Card.Body>
      </Card>
    );
  };

  return (
    <Page title="Minhas listas" subtitle={`Olá, ${profile?.nome?.split(' ')[0] ?? ''}! Estas são as listas delegadas para você.`}>
      {visita && (
        <div style={{ marginBottom: 16 }}>
          <Alert variant="info" message={`Check-in aberto em ${visita.clientes?.nome} desde ${dataHora(visita.checkin_em)}`}
            actionLabel="Abrir" onAction={() => nav(visita.lista_id ? `/lista/${visita.lista_id}` : '/checkin')} />
        </div>
      )}
      <div className="chips" style={{ marginBottom: 16 }}>
        <Pill label={`Reposição nos clientes (${nAbertas('reposicao')})`} active={tipo === 'reposicao'} onClick={() => { params.set('tipo', 'reposicao'); setParams(params, { replace: true }); }} />
        <Pill label={`Compras (${nAbertas('compra')})`} active={tipo === 'compra'} onClick={() => { params.set('tipo', 'compra'); setParams(params, { replace: true }); }} />
      </div>
      {loading && !data ? <Loading /> : !abertas.length ? <Empty>{tipo === 'compra' ? 'Nenhuma compra pendente.' : 'Nenhuma reposição pendente. Bom trabalho!'}</Empty> : <div className="cards">{abertas.map(card)}</div>}
      {concluidas.length > 0 && (
        <div style={{ marginTop: 32 }} className="stack">
          <Text as="h2" variant="titleSm">Concluídas recentemente</Text>
          <div className="cards">{concluidas.map(card)}</div>
        </div>
      )}
    </Page>
  );
}
