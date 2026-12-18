import { useMemo, useState } from 'react';
import { Badge, Select, Table } from '@simple-ds/react';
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
      <div className="row" style={{ marginBottom: 16 }}>
        <Select label="Colaborador" searchable options={(data?.repositores || []).map((r) => ({ label: r.nome, value: r.id }))} value={repositor} onChange={(v) => setRepositor((v as string) || null)} />
        <Select label="Cliente" searchable options={(data?.clientes || []).map((r) => ({ label: r.nome, value: r.id }))} value={cliente} onChange={(v) => setCliente((v as string) || null)} />
      </div>
      <Table bordered loading={loading} keyField="id"
        columns={[
          { key: 'cliente', title: 'Cliente', render: (_, v: any) => <div><div style={{ fontWeight: 600 }}>{v.clientes?.nome}</div><div className="muted small">{v.listas?.titulo || 'Visita avulsa'}</div></div> },
          { key: 'repositor', title: 'Colaborador', render: (_, v: any) => v.profiles?.nome },
          { key: 'checkin_em', title: 'Check-in', render: (_, v: any) => (
            <div className="small">{dataHora(v.checkin_em)}<br />
              {v.checkin_lat != null ? <a className="link" href={linkMapa(v.checkin_lat, v.checkin_lng)} target="_blank" rel="noreferrer">{v.checkin_distancia_m != null ? `${v.checkin_distancia_m} m do cliente` : 'ver no mapa'}</a> : <span className="muted">sem GPS</span>}
            </div>) },
          { key: 'checkout_em', title: 'Check-out', render: (_, v: any) => v.checkout_em ? (
            <div className="small">{dataHora(v.checkout_em)}<br /><span className="muted">{duracao(v.checkin_em, v.checkout_em)} no cliente</span></div>
          ) : <Badge size="sm" variant="scheme-color" label="No cliente agora" /> },
          { key: 'local', title: 'Local', render: (_, v: any) => v.checkin_no_local == null ? <span className="muted small">—</span> : v.checkin_no_local ? <Badge size="sm" variant="success" label="No local" /> : <Badge size="sm" variant="alert" label="Fora do raio" /> },
        ]}
        rows={linhas}
      />
    </Page>
  );
}
