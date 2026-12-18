import { useState } from 'react';
import { Alert, Badge, Button, Card, Input, Text } from '@simple-ds/react';
import { Painel } from '../../components/Painel';
import { AlertUrgentRegular } from '@fluentui/react-icons';
import { Empty, Loading, Page } from '../../components/Page';
import { ItensEditor, type ItemEdit } from '../../components/ItensEditor';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { useNovo } from '../../lib/useNovo';
import { dataHora, num, numStr, qtd, STATUS_CHAMADO } from '../../lib/format';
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

  return (
    <Page title="Chamados de emergência" subtitle={data?.cliente}
      actions={<Button label="Abrir chamado" iconLeft={<AlertUrgentRegular />} size="lg" onClick={abrir} />}>
      {loading && !data ? <Loading /> : !data?.chamados.length ? (
        <Empty>Está faltando algum produto? Toque em “Abrir chamado” e avisaremos a equipe na hora.</Empty>
      ) : (
        <div className="cards">
          {data.chamados.map((c) => (
            <Card key={c.id} bordered>
              <Card.Header title={dataHora(c.created_at)}
                right={<Badge size="sm" variant={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].variant} label={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].label} />} />
              <Card.Body>
                <div className="stack-sm">
                  {c.descricao && <Text as="p" variant="bodyMd">{c.descricao}</Text>}
                  {c.chamado_itens.map((i: any) => <div key={i.id} className="small">• {i.insumos?.nome ?? i.descricao} {i.quantidade ? `(${qtd(i.quantidade, i.insumos?.unidade)})` : ''}</div>)}
                  {c.resposta && <Alert variant="info" size="md" message={`Resposta: ${c.resposta}`} />}
                </div>
              </Card.Body>
              {c.status === 'aberto' && <Card.Footer><Button variant="link" label="Cancelar chamado" onClick={() => cancelar(c.id)} /></Card.Footer>}
            </Card>
          ))}
        </div>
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
