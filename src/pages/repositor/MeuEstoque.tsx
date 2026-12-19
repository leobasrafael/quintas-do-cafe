import { Text } from '@simple-ds/react';
import { Empty, Loading, Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { dataHora, qtd } from '../../lib/format';

/** Insumos que o colaborador está levando. */
export default function MeuEstoque() {
  const { profile } = useAuth();
  const { data, loading } = useData(async () =>
    (check(await supabase.from('estoque_colaborador').select('*, insumos(nome, unidade)').eq('colaborador_id', profile!.id)) as any[])
      .filter((e) => Number(e.quantidade) !== 0).sort((a, b) => a.insumos.nome.localeCompare(b.insumos.nome)), [profile?.id]);
  return (
    <Page title="Meu estoque" subtitle="Insumos entregues a você. Nas reposições, o que você marca como OK sai primeiro daqui.">
      {loading && !data ? <Loading /> : !data?.length ? <Empty>Você não está com nenhum insumo agora.</Empty> : (
        <div className="stack-sm">
          {data.map((e) => (
            <div className="item-line" key={e.insumo_id}>
              <div className="grow"><div className="nome">{e.insumos.nome}</div><div className="muted small">Atualizado {dataHora(e.atualizado_em)}</div></div>
              <Text as="span" variant="titleSm">{qtd(e.quantidade, e.insumos.unidade)}</Text>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
