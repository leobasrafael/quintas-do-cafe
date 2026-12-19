import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Pill, Select } from '@simple-ds/react';
import { Filtros, Linha as LinhaLista, Lista as ListaUI } from '../../components/Lista';
import { AddRegular } from '@fluentui/react-icons';
import { Page } from '../../components/Page';
import { ListaForm, listaVazia } from '../../components/ListaForm';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { useNovo } from '../../lib/useNovo';
import { carregaCadastros } from '../../lib/cadastros';
import { data as fmtData, STATUS_LISTA } from '../../lib/format';
import type { Lista, StatusLista } from '../../lib/types';

type Linha = Lista & { clientes: { nome: string } | null; profiles: { nome: string } | null; lista_itens: { status: string }[] };

export default function Listas() {
  const nav = useNavigate();
  const { data, loading, reload } = useData(async () => {
    const [l, cad] = await Promise.all([
      supabase.from('listas').select('*, clientes(nome), profiles:repositor_id(nome), lista_itens(status)').order('created_at', { ascending: false }).limit(300),
      carregaCadastros(),
    ]);
    return { listas: check(l) as Linha[], cad };
  });
  const [status, setStatus] = useState<StatusLista | 'abertas' | 'todas'>('abertas');
  const [repositor, setRepositor] = useState<string | null>(null);
  const [params] = useSearchParams();
  const [nova, setNova] = useState<string | null | false>(false);
  useNovo(() => setNova(params.get('cliente')), !!data);

  const linhas = useMemo(() => (data?.listas || []).filter((l) =>
    (status === 'todas' || (status === 'abertas' ? ['pendente', 'em_andamento'].includes(l.status) : l.status === status)) &&
    (!repositor || l.repositor_id === repositor)), [data, status, repositor]);

  return (
    <Page title="Listas" subtitle="Monte listas de reposição ou compra e delegue a um colaborador"
      actions={<Button label="Nova lista" iconLeft={<AddRegular />} onClick={() => setNova(null)} />}>
      <Filtros>
        {(['abertas', 'pendente', 'em_andamento', 'concluida', 'cancelada', 'todas'] as const).map((s) => (
          <Pill key={s} label={s === 'abertas' ? 'Abertas' : s === 'todas' ? 'Todas' : STATUS_LISTA[s].label} active={status === s} onClick={() => setStatus(s)} />
        ))}
        <Select label="Colaborador" options={(data?.cad.repositores || []).map((r) => ({ label: r.nome, value: r.id }))} value={repositor} onChange={(v) => setRepositor((v as string) || null)} />
      </Filtros>
      <ListaUI loading={loading} count={linhas.length} vazio="Nenhuma lista aqui. Toque em Nova lista para criar.">
        {linhas.map((l) => {
          const total = l.lista_itens.length, ok = l.lista_itens.filter((i) => i.status === 'ok').length, nf = l.lista_itens.filter((i) => i.status === 'nao_encontrado').length;
          return (
            <LinhaLista key={l.id} titulo={l.titulo}
              detalhe={<>{l.tipo === 'compra' ? 'Compra' : 'Reposição'}{l.clientes ? ` · ${l.clientes.nome}` : ''} · {l.profiles?.nome || 'Não delegada'}{l.data_prevista ? ` · ${fmtData(l.data_prevista)}` : ''}</>}
              etiquetas={<>
                <Badge size="sm" variant={STATUS_LISTA[l.status].variant} label={STATUS_LISTA[l.status].label} />
                {nf > 0 && <Badge size="sm" variant="error" label={`${nf} em falta`} />}
              </>}
              valor={`${ok}/${total}`} valorDetalhe="itens"
              onClick={() => nav(`/listas/${l.id}`)} />
          );
        })}
      </ListaUI>
      {nova !== false && data && (
        <ListaForm inicial={{ ...listaVazia(), cliente_id: nova }} sugerir={!!nova} {...data.cad} onClose={() => setNova(false)} onSaved={(id) => { setNova(false); reload(); nav(`/listas/${id}`); }} />
      )}
    </Page>
  );
}
