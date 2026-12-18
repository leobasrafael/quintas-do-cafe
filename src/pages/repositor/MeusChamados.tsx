import { Badge, Button, Card, Text } from '@simple-ds/react';
import { Empty, Loading, Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { dataHora, qtd, STATUS_CHAMADO } from '../../lib/format';

export default function MeusChamados() {
  const { profile } = useAuth();
  const { data, loading, reload } = useData(async () => check(await supabase.from('chamados')
    .select('*, clientes(nome, endereco), chamado_itens(*, insumos(nome, unidade))').eq('repositor_id', profile!.id)
    .order('created_at', { ascending: false }).limit(50)) as any[]);

  return (
    <Page title="Chamados" subtitle="Emergências de clientes delegadas para você">
      {loading && !data ? <Loading /> : !data?.length ? <Empty>Nenhum chamado para você.</Empty> : (
        <div className="cards">
          {data.map((c) => (
            <Card key={c.id} bordered>
              <Card.Header title={c.clientes?.nome} subtitle={dataHora(c.created_at)}
                right={<Badge size="sm" variant={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].variant} label={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].label} />} />
              <Card.Body>
                <div className="stack-sm">
                  {c.descricao && <Text as="p" variant="bodyMd">{c.descricao}</Text>}
                  {c.chamado_itens.map((i: any) => <div key={i.id} className="small">• {i.insumos?.nome ?? i.descricao} {i.quantidade ? `(${qtd(i.quantidade, i.insumos?.unidade)})` : ''}</div>)}
                  {c.clientes?.endereco && <span className="muted small">{c.clientes.endereco}</span>}
                </div>
              </Card.Body>
              {c.status !== 'resolvido' && c.status !== 'cancelado' && (
                <Card.Footer>
                  <Button label="Marcar como resolvido" onClick={async () => {
                    await acao(async () => { check(await supabase.from('chamados').update({ status: 'resolvido', resolvido_em: new Date().toISOString() }).eq('id', c.id)); }, 'Chamado resolvido');
                    reload();
                  }} />
                </Card.Footer>
              )}
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}
