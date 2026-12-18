import { Badge } from '@simple-ds/react';
import { Empty, Loading, Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { dataHora, duracao } from '../../lib/format';

export default function MinhasVisitas() {
  const { profile } = useAuth();
  const { data, loading } = useData(async () => check(await supabase.from('visitas').select('*, clientes(nome), listas(titulo)')
    .eq('repositor_id', profile!.id).order('checkin_em', { ascending: false }).limit(100)) as any[]);
  return (
    <Page title="Minhas visitas" subtitle="Seu histórico de check-in e check-out">
      {loading && !data ? <Loading /> : !data?.length ? <Empty>Nenhuma visita registrada.</Empty> : (
        <div>
          {data.map((v) => (
            <div className="item-line" key={v.id}>
              <div className="grow">
                <div className="nome">{v.clientes?.nome}</div>
                <div className="muted small">{dataHora(v.checkin_em)}{v.checkout_em ? ` até ${dataHora(v.checkout_em)} · ${duracao(v.checkin_em, v.checkout_em)}` : ''}{v.listas?.titulo ? ` · ${v.listas.titulo}` : ''}</div>
              </div>
              {!v.checkout_em ? <Badge size="sm" variant="scheme-color" label="Em andamento" /> : v.checkin_no_local === false ? <Badge size="sm" variant="alert" label="Fora do raio" /> : null}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
