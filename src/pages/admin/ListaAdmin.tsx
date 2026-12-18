import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Badge, Button, Card, Modal, Text } from '@simple-ds/react';
import { ArrowLeftRegular, CopyRegular, EditRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import { ListaForm, listaParaForm, type ListaFormData } from '../../components/ListaForm';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { carregaCadastros } from '../../lib/cadastros';
import { data as fmtData, dataHora, duracao, qtd, STATUS_ITEM, STATUS_LISTA } from '../../lib/format';
import { linkMapa } from '../../lib/geo';
import type { Lista, ListaItem, Visita } from '../../lib/types';

export default function ListaAdmin() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, reload } = useData(async () => {
    const [l, it, v, cad] = await Promise.all([
      supabase.from('listas').select('*, clientes(nome, endereco), profiles:repositor_id(nome)').eq('id', id).single(),
      supabase.from('lista_itens').select('*, insumos(nome, unidade, estoque_atual)').eq('lista_id', id).order('atualizado_em'),
      supabase.from('visitas').select('*').eq('lista_id', id).order('checkin_em', { ascending: false }),
      carregaCadastros(),
    ]);
    return {
      lista: check(l) as Lista & { clientes: { nome: string; endereco: string | null } | null; profiles: { nome: string } | null },
      itens: check(it) as (ListaItem & { insumos: { nome: string; unidade: string; estoque_atual: number } })[],
      visitas: check(v) as Visita[],
      cad,
    };
  }, [id]);
  const [editar, setEditar] = useState<ListaFormData | null>(null);
  const [confirmar, setConfirmar] = useState<null | 'cancelar' | 'excluir'>(null);

  if (loading && !data) return <Loading />;
  if (!data) return null;
  const { lista: l, itens, visitas } = data;
  const st = STATUS_LISTA[l.status];
  const aberta = l.status === 'pendente' || l.status === 'em_andamento';
  const faltas = itens.filter((i) => i.status === 'nao_encontrado');

  async function setStatus(status: Lista['status']) {
    await acao(async () => {
      check(await supabase.from('listas').update({ status, concluida_em: status === 'concluida' ? new Date().toISOString() : null }).eq('id', l.id));
    }, 'Lista atualizada');
    reload();
  }

  function duplicar() {
    const f = listaParaForm(l, itens);
    setEditar({ ...f, id: undefined, data_prevista: '', chamado_id: null });
  }

  return (
    <Page title={l.titulo}
      subtitle={<>{l.tipo === 'compra' ? 'Compra para o estoque' : 'Reposição'}{l.clientes ? ` · ${l.clientes.nome}` : ''} · {l.profiles?.nome ? `Colaborador: ${l.profiles.nome}` : 'Não delegada'} · Previsão {fmtData(l.data_prevista)}</>}
      actions={<>
        <Button variant="link" label="Voltar" iconLeft={<ArrowLeftRegular />} onClick={() => nav('/listas')} />
        <Button variant="ghost" label="Duplicar" iconLeft={<CopyRegular />} onClick={duplicar} />
        {aberta && <Button label="Editar" iconLeft={<EditRegular />} onClick={() => setEditar(listaParaForm(l, itens))} />}
      </>}>
      <div className="stack">
        <div className="row"><Badge label={st.label} variant={st.variant} />
          {l.iniciada_em && <span className="muted small">Iniciada {dataHora(l.iniciada_em)}</span>}
          {l.concluida_em && <span className="muted small">· Concluída {dataHora(l.concluida_em)}</span>}
        </div>
        {l.observacoes && <Alert variant="neutral" message={l.observacoes} />}
        {faltas.length > 0 && <Alert variant="error" message={`O colaborador não encontrou ${faltas.length} item(ns): ${faltas.map((f) => f.insumos.nome).join(', ')}`} />}

        <Card bordered>
          <Card.Header title="Itens" subtitle={`${itens.filter((i) => i.status === 'ok').length} de ${itens.length} conferidos`} />
          <Card.Body>
            {itens.map((i) => (
              <div className="item-line" key={i.id}>
                <div className="grow">
                  <div className="nome">{i.insumos.nome}</div>
                  <div className="muted small">
                    Pedido {qtd(i.quantidade, i.insumos.unidade)}
                    {i.status === 'ok' && i.quantidade_atendida != null && Number(i.quantidade_atendida) !== Number(i.quantidade) ? ` · Atendido ${qtd(i.quantidade_atendida, i.insumos.unidade)}` : ''}
                    {aberta && l.tipo === 'reposicao' ? ` · Em estoque ${qtd(i.insumos.estoque_atual, i.insumos.unidade)}` : ''}
                    {i.observacao ? ` · “${i.observacao}”` : ''}
                  </div>
                </div>
                <Badge size="sm" variant={STATUS_ITEM[i.status].variant} label={STATUS_ITEM[i.status].label} />
              </div>
            ))}
          </Card.Body>
        </Card>

        <Card bordered>
          <Card.Header title="Visitas" />
          <Card.Body>
            {!visitas.length ? <Text as="p" variant="bodySm">Nenhum check-in feito para esta lista.</Text> : visitas.map((v) => (
              <div className="item-line" key={v.id}>
                <div className="grow">
                  <div className="nome">Check-in {dataHora(v.checkin_em)} {v.checkout_em ? `· Check-out ${dataHora(v.checkout_em)}` : ''}</div>
                  <div className="muted small">
                    Duração {duracao(v.checkin_em, v.checkout_em)}
                    {v.checkin_distancia_m != null ? ` · a ${v.checkin_distancia_m} m do cliente` : ''}
                    {v.checkin_lat != null && <> · <a className="link" href={linkMapa(v.checkin_lat, v.checkin_lng!)} target="_blank" rel="noreferrer">mapa</a></>}
                  </div>
                </div>
                {v.checkin_no_local === false ? <Badge size="sm" variant="alert" label="Fora do local" /> : !v.checkout_em ? <Badge size="sm" variant="scheme-color" label="No cliente" /> : null}
              </div>
            ))}
          </Card.Body>
        </Card>

        <div className="row">
          {aberta && <Button variant="ghost" label="Marcar como concluída" onClick={() => setStatus('concluida')} />}
          {aberta && <Button variant="link" label="Cancelar lista" onClick={() => setConfirmar('cancelar')} />}
          {!aberta && <Button variant="ghost" label="Reabrir lista" onClick={() => setStatus('em_andamento')} />}
          <Button variant="link" label="Excluir lista" onClick={() => setConfirmar('excluir')} />
        </div>
      </div>

      {editar && (
        <ListaForm inicial={editar} {...data.cad} onClose={() => setEditar(null)}
          onSaved={(novoId) => { setEditar(null); if (novoId !== l.id) nav(`/listas/${novoId}`); else reload(); }} />
      )}
      {confirmar && (
        <Modal isOpen onClose={() => setConfirmar(null)} title={confirmar === 'cancelar' ? 'Cancelar lista' : 'Excluir lista'}
          primaryLabel={confirmar === 'cancelar' ? 'Cancelar lista' : 'Excluir'}
          onPrimary={async () => {
            if (confirmar === 'cancelar') { await setStatus('cancelada'); setConfirmar(null); return; }
            if (await acao(async () => {
              // desfaz as movimentações de estoque geradas pelos itens antes de excluir
              check(await supabase.from('movimentacoes').delete().in('lista_item_id', itens.map((i) => i.id)));
              check(await supabase.from('listas').delete().eq('id', l.id));
            }, 'Lista excluída')) nav('/listas');
          }}
          secondaryLabel="Voltar" onSecondary={() => setConfirmar(null)}>
          <Text as="p" variant="bodyMd">
            {confirmar === 'cancelar' ? 'O colaborador deixa de ver esta lista. O estoque já movimentado continua registrado.' : 'A lista e seus itens serão apagados e o estoque movimentado por ela será desfeito.'}
          </Text>
        </Modal>
      )}
    </Page>
  );
}
