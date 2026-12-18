import { Empty, Loading, Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { dataHora, duracao } from '../../lib/format';
import { Badge } from '@simple-ds/react';

export default function VisitasCliente() {
  const { profile } = useAuth();
  const { data, loading } = useData(async () => check(await supabase.from('visitas').select('id, checkin_em, checkout_em')
    .eq('cliente_id', profile!.cliente_id!).order('checkin_em', { ascending: false }).limit(60)) as { id: string; checkin_em: string; checkout_em: string | null }[]);
  return (
    <Page title="Visitas recebidas" subtitle="Quando nossa equipe esteve no seu ponto">
      {loading && !data ? <Loading /> : !data?.length ? <Empty>Nenhuma visita registrada ainda.</Empty> : (
        <div>
          {data.map((v) => (
            <div className="item-line" key={v.id}>
              <div className="grow"><div className="nome">{dataHora(v.checkin_em)}</div>
                <div className="muted small">{v.checkout_em ? `Saída ${dataHora(v.checkout_em)} · ${duracao(v.checkin_em, v.checkout_em)}` : 'Equipe no local agora'}</div></div>
              {!v.checkout_em && <Badge size="sm" variant="scheme-color" label="No local" />}
            </div>
          ))}
        </div>
      )}
    </Page>
  );
}
