import { useMemo, useState } from 'react';
import { Badge, Select } from '@simple-ds/react';
import { Filtros, Linha, Lista } from '../../components/Lista';
import { Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { dataHora, duracao } from '../../lib/format';
import { linkMapa } from '../../lib/geo';

export default function VisitasAdmin() {
  const { data, loading } = useData(async () => {
    const [v, r, c] = await Promise.all([
      supabase.from('visitas').select('*, clientes(nome), profiles:repositor_id(nome), listas(titulo)').order('checkin_em', { ascending: false }).limit(500),
      supabase.from('profiles').select('id, nome').eq('papel', 'repositor').order('nome'),
      supabase.from('clientes').select('id, nome').order('nome'),
    ]);
    return { visitas: check(v) as any[], repositores: check(r) as any[], clientes: check(c) as any[] };
  });
  const [repositor, setRepositor] = useState<string | null>(null);
  const [cliente, setCliente] = useState<string | null>(null);
  const linhas = useMemo(() => (data?.visitas || []).filter((v) => (!repositor || v.repositor_id === repositor) && (!cliente || v.cliente_id === cliente)), [data, repositor, cliente]);

  return (
    <Page title="Visitas" subtitle="Check-ins e check-outs dos colaboradores, com a distância até o cliente">
      <Filtros>
        <Select label="Colaborador" searchable options={(data?.repositores || []).map((r) => ({ label: r.nome, value: r.id }))} value={repositor} onChange={(v) => setRepositor((v as string) || null)} />
        <Select label="Cliente" searchable options={(data?.clientes || []).map((r) => ({ label: r.nome, value: r.id }))} value={cliente} onChange={(v) => setCliente((v as string) || null)} />
      </Filtros>
      <Lista loading={loading} count={linhas.length} vazio="Nenhuma visita registrada.">
        {linhas.map((v) => (
          <Linha key={v.id} titulo={v.clientes?.nome}
            detalhe={<>
              {v.profiles?.nome} · {v.listas?.titulo || 'Visita avulsa'}<br />
              Entrada {dataHora(v.checkin_em)}
              {v.checkin_lat != null ? <> · <a className="link" href={linkMapa(v.checkin_lat, v.checkin_lng)} target="_blank" rel="noreferrer">{v.checkin_distancia_m != null ? `${v.checkin_distancia_m} m do cliente` : 'ver no mapa'}</a></> : ' · sem GPS'}
              {v.checkout_em && <><br />Saída {dataHora(v.checkout_em)} · {duracao(v.checkin_em, v.checkout_em)} no cliente</>}
            </>}
            etiquetas={<>
              {!v.checkout_em && <Badge size="sm" variant="scheme-color" label="No cliente agora" />}
              {v.checkin_no_local === true && <Badge size="sm" variant="success" label="No local" />}
              {v.checkin_no_local === false && <Badge size="sm" variant="alert" label="Fora do raio" />}
            </>} />
        ))}
      </Lista>
    </Page>
  );
}
