import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, StatCard, Text } from '@simple-ds/react';
import { AlertUrgentRegular, BoxRegular, ClipboardTaskListLtrRegular, VehicleTruckProfileRegular, WarningRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { debounce, useData } from '../../lib/useData';
import { dataHora, duracao, pct, qtd, STATUS_CHAMADO } from '../../lib/format';
import type { Insumo } from '../../lib/types';

export default function Dashboard() {
  const nav = useNavigate();
  const { data, loading, reload } = useData(async () => {
    const semana = new Date(Date.now() - 7 * 864e5).toISOString();
    const [ins, listas, chamados, campo, faltas, cli, nomes] = await Promise.all([
      supabase.from('insumos').select('*').eq('ativo', true),
      supabase.from('listas').select('id', { count: 'exact', head: true }).in('status', ['pendente', 'em_andamento']),
      supabase.from('chamados').select('*, clientes(nome)').in('status', ['aberto', 'em_atendimento']).order('created_at', { ascending: false }),
      supabase.from('visitas').select('*, clientes(nome), profiles:repositor_id(nome)').is('checkout_em', null).order('checkin_em'),
      supabase.from('lista_itens').select('id, lista_id, observacao, atualizado_em, insumos(nome), listas(titulo, profiles:repositor_id(nome))').eq('status', 'nao_encontrado').gte('atualizado_em', semana).order('atualizado_em', { ascending: false }).limit(15),
      supabase.from('v_cliente_estoque').select('cliente_id, insumo_id, estoque_estimado, capacidade, percentual, dias_restantes, alerta').eq('atencao', true).order('percentual'),
      supabase.from('clientes').select('id, nome'),
    ]);
    const insumos = check(ins) as Insumo[];
    const nomeCli = new Map((check(nomes) as { id: string; nome: string }[]).map((c) => [c.id, c.nome]));
    const acabando = (check(cli) as any[]).map((c) => ({ ...c, cliente: nomeCli.get(c.cliente_id) ?? '', insumo: insumos.find((i) => i.id === c.insumo_id) })).filter((c) => c.insumo);
    return {
      baixos: insumos.filter((i) => Number(i.estoque_atual) <= Number(i.estoque_minimo)).sort((a, b) => a.estoque_atual - b.estoque_atual),
      listasAbertas: listas.count ?? 0,
      acabando,
      chamados: check(chamados) as any[],
      campo: check(campo) as any[],
      faltas: check(faltas) as any[],
    };
  });

  useEffect(() => {
    const r = debounce(() => reload());
    const canal = supabase.channel('dash')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chamados' }, r)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visitas' }, r)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lista_itens' }, r)
      .subscribe();
    return () => { r.cancel(); supabase.removeChannel(canal); };
  }, [reload]);

  if (loading && !data) return <Loading />;
  if (!data) return null;
  const abertos = data.chamados.filter((c) => c.status === 'aberto').length;

  return (
    <Page title="Painel" subtitle="Visão geral do estoque, das listas e da equipe em campo">
      <div className="stats">
        <StatCard width="fill" value={abertos} label="Chamados de emergência abertos" icon={<AlertUrgentRegular />} />
        <StatCard width="fill" value={new Set(data.acabando.filter((c) => c.alerta).map((c) => c.cliente_id)).size} label="Clientes com insumo perto do fim (10%)" icon={<WarningRegular />} />
        <StatCard width="fill" value={data.baixos.length} label="Insumos no mínimo ou abaixo" icon={<BoxRegular />} />
        <StatCard width="fill" value={data.listasAbertas} label="Listas em aberto" icon={<ClipboardTaskListLtrRegular />} />
        <StatCard width="fill" value={data.campo.length} label="Colaboradores em clientes agora" icon={<VehicleTruckProfileRegular />} />
      </div>
      <div className="cards">
        <Card bordered>
          <Card.Header title="Clientes para abastecer" right={<Button variant="link" label="Ver estoque" onClick={() => nav('/estoque?aba=clientes')} />} />
          <Card.Body>
            {!data.acabando.length ? <Text as="p" variant="bodySm">Nenhum cliente perto de acabar. O alerta aparece quando um insumo chega a 10% da capacidade das máquinas.</Text> : data.acabando.slice(0, 8).map((c) => (
              <div className="item-line" key={c.cliente_id + c.insumo_id} style={{ cursor: 'pointer' }} onClick={() => nav(`/listas?novo=1&cliente=${c.cliente_id}`)}>
                <div className="grow"><div className="nome">{c.cliente}</div>
                  <div className="muted small">{c.insumo.nome}: {qtd(c.estoque_estimado, c.insumo.unidade)} de {qtd(c.capacidade, c.insumo.unidade)}{c.dias_restantes != null ? ` · ~${Math.floor(c.dias_restantes)} dia(s)` : ''}</div></div>
                <Badge size="sm" variant={c.alerta ? 'error' : 'alert'} label={pct(c.percentual)} />
              </div>
            ))}
          </Card.Body>
        </Card>
        <Card bordered>
          <Card.Header title="Chamados" right={<Button variant="link" label="Ver todos" onClick={() => nav('/chamados')} />} />
          <Card.Body>
            {!data.chamados.length ? <Text as="p" variant="bodySm">Nenhum chamado em aberto.</Text> : data.chamados.slice(0, 6).map((c) => (
              <div className="item-line" key={c.id}>
                <div className="grow"><div className="nome">{c.clientes?.nome}</div><div className="muted small">{dataHora(c.created_at)}{c.descricao ? ` · ${c.descricao}` : ''}</div></div>
                <Badge size="sm" variant={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].variant} label={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].label} />
              </div>
            ))}
          </Card.Body>
        </Card>
        <Card bordered>
          <Card.Header title="Itens não encontrados (7 dias)" />
          <Card.Body>
            {!data.faltas.length ? <Text as="p" variant="bodySm">Nenhuma falta relatada.</Text> : data.faltas.map((f) => (
              <div className="item-line" key={f.id} style={{ cursor: 'pointer' }} onClick={() => nav(`/listas/${f.lista_id}`)}>
                <div className="grow"><div className="nome">{f.insumos?.nome}</div>
                  <div className="muted small">{f.listas?.titulo}{f.listas?.profiles?.nome ? ` · ${f.listas.profiles.nome}` : ''} · {dataHora(f.atualizado_em)}{f.observacao ? ` · “${f.observacao}”` : ''}</div></div>
              </div>
            ))}
          </Card.Body>
        </Card>
        <Card bordered>
          <Card.Header title="Em campo agora" />
          <Card.Body>
            {!data.campo.length ? <Text as="p" variant="bodySm">Nenhum colaborador com check-in aberto.</Text> : data.campo.map((v) => (
              <div className="item-line" key={v.id}>
                <div className="grow"><div className="nome">{v.profiles?.nome}</div><div className="muted small">{v.clientes?.nome} · há {duracao(v.checkin_em, null)}</div></div>
                {v.checkin_no_local === false && <Badge size="sm" variant="alert" label="Fora do local" />}
              </div>
            ))}
          </Card.Body>
        </Card>
        <Card bordered>
          <Card.Header title="Estoque baixo" right={<Button variant="link" label="Estoque" onClick={() => nav('/estoque')} />} />
          <Card.Body>
            {!data.baixos.length ? <Text as="p" variant="bodySm">Todos os insumos acima do mínimo.</Text> : data.baixos.slice(0, 8).map((i) => (
              <div className="item-line" key={i.id}>
                <div className="grow nome">{i.nome}</div>
                <span className="estoque-baixo small">{qtd(i.estoque_atual, i.unidade)}</span>
                <span className="muted small">mín. {qtd(i.estoque_minimo, i.unidade)}</span>
              </div>
            ))}
          </Card.Body>
        </Card>
      </div>
    </Page>
  );
}
