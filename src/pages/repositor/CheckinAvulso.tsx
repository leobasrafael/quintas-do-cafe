import { useEffect, useState } from 'react';
import { Select, Text } from '@simple-ds/react';
import { Loading, Page } from '../../components/Page';
import { VisitaControle, useVisitaAberta } from '../../components/VisitaControle';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import type { Cliente } from '../../lib/types';

export default function CheckinAvulso() {
  const { visita, carregando } = useVisitaAberta();
  const { data } = useData(async () => check(await supabase.from('clientes').select('id, nome, endereco').eq('ativo', true).order('nome')) as Pick<Cliente, 'id' | 'nome' | 'endereco'>[]);
  const [cliente, setCliente] = useState<string | null>(null);
  useEffect(() => { if (visita) setCliente(visita.cliente_id); }, [visita]);

  if (carregando || !data) return <Loading />;
  const sel = data.find((c) => c.id === cliente);
  return (
    <Page title="Check-in" subtitle="Registre chegada e saída em um cliente, mesmo sem lista">
      <div className="stack" style={{ maxWidth: 520 }}>
        <Select trigger="input" label="Cliente" width="fill" searchable options={data.map((c) => ({ label: c.nome, value: c.id }))}
          value={cliente} onChange={(v) => setCliente((v as string) || null)} disabled={!!visita} />
        {sel?.endereco && <Text as="p" variant="bodySm">{sel.endereco}</Text>}
        {sel && <VisitaControle key={sel.id} clienteId={sel.id} clienteNome={sel.nome} />}
      </div>
    </Page>
  );
}
