import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, IconButton } from '@simple-ds/react';
import { Linha, Lista } from '../../components/Lista';
import { ClipboardTaskListLtrRegular } from '@fluentui/react-icons';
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

  const clientesAlerta = new Set(data.acabando.filter((c) => c.alerta).map((c) => c.cliente_id)).size;
  return (
    <Page title="Painel" subtitle="O que precisa da sua atenção agora">
      <div className="stats-compacto">
        <button type="button" className={`stat${abertos ? ' alerta' : ''}`} onClick={() => nav('/chamados')}><b>{abertos}</b><span>Chamados abertos</span></button>
        <button type="button" className={`stat${clientesAlerta ? ' alerta' : ''}`} onClick={() => nav('/estoque?aba=clientes')}><b>{clientesAlerta}</b><span>Clientes perto do fim (10%)</span></button>
        <button type="button" className={`stat${data.baixos.length ? ' alerta' : ''}`} onClick={() => nav('/estoque')}><b>{data.baixos.length}</b><span>Insumos no mínimo</span></button>
        <button type="button" className="stat" onClick={() => nav('/listas')}><b>{data.listasAbertas}</b><span>Listas em aberto</span></button>
        <button type="button" className="stat" onClick={() => nav('/visitas')}><b>{data.campo.length}</b><span>Colaboradores em campo</span></button>
      </div>

      <div className="secao-titulo"><h2>Clientes para abastecer</h2><Button variant="link" label="Ver estoque" onClick={() => nav('/estoque?aba=clientes')} /></div>
      <Lista count={data.acabando.length} vazio="Nenhum cliente perto de acabar.">
        {data.acabando.slice(0, 8).map((c) => (
          <Linha key={c.cliente_id + c.insumo_id} titulo={c.cliente}
            detalhe={`${c.insumo.nome}: ${qtd(c.estoque_estimado, c.insumo.unidade)} de ${qtd(c.capacidade, c.insumo.unidade)}${c.dias_restantes != null ? ` · ~${Math.floor(c.dias_restantes)} dia(s)` : ''}`}
            valor={<Badge size="sm" variant={c.alerta ? 'error' : 'alert'} label={pct(c.percentual)} />}
            onClick={() => nav(`/clientes/${c.cliente_id}`)}
            acoes={<IconButton icon={<ClipboardTaskListLtrRegular />} aria-label="Montar reposição" variant="neutral" onClick={() => nav(`/listas?novo=1&cliente=${c.cliente_id}`)} />} />
        ))}
      </Lista>

      <div className="secao-titulo"><h2>Chamados</h2><Button variant="link" label="Ver todos" onClick={() => nav('/chamados')} /></div>
      <Lista count={data.chamados.length} vazio="Nenhum chamado em aberto.">
        {data.chamados.slice(0, 6).map((c) => (
          <Linha key={c.id} titulo={c.clientes?.nome} detalhe={`${dataHora(c.created_at)}${c.descricao ? ` · ${c.descricao}` : ''}`}
            etiquetas={<Badge size="sm" variant={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].variant} label={STATUS_CHAMADO[c.status as keyof typeof STATUS_CHAMADO].label} />}
            onClick={() => nav('/chamados')} />
        ))}
      </Lista>

      <div className="secao-titulo"><h2>Em campo agora</h2><Button variant="link" label="Visitas" onClick={() => nav('/visitas')} /></div>
      <Lista count={data.campo.length} vazio="Nenhum colaborador com check-in aberto.">
        {data.campo.map((v) => (
          <Linha key={v.id} titulo={v.profiles?.nome} detalhe={`${v.clientes?.nome} · há ${duracao(v.checkin_em, null)}`}
            etiquetas={v.checkin_no_local === false ? <Badge size="sm" variant="alert" label="Fora do local" /> : undefined}
            onClick={() => nav(`/clientes/${v.cliente_id}`)} />
        ))}
      </Lista>

      {data.faltas.length > 0 && <>
        <div className="secao-titulo"><h2>Itens não encontrados (7 dias)</h2></div>
        <Lista count={data.faltas.length}>
          {data.faltas.map((f) => (
            <Linha key={f.id} titulo={f.insumos?.nome}
              detalhe={`${f.listas?.titulo ?? ''}${f.listas?.profiles?.nome ? ` · ${f.listas.profiles.nome}` : ''} · ${dataHora(f.atualizado_em)}${f.observacao ? ` · “${f.observacao}”` : ''}`}
              onClick={() => nav(`/listas/${f.lista_id}`)} />
          ))}
        </Lista>
      </>}

      <div className="secao-titulo"><h2>Estoque baixo no depósito</h2><Button variant="link" label="Estoque" onClick={() => nav('/estoque')} /></div>
      <Lista count={data.baixos.length} vazio="Todos os insumos acima do mínimo.">
        {data.baixos.slice(0, 8).map((i) => (
          <Linha key={i.id} titulo={i.nome} detalhe={`mínimo ${qtd(i.estoque_minimo, i.unidade)}`} valor={qtd(i.estoque_atual, i.unidade)} valorAlerta onClick={() => nav('/estoque')} />
        ))}
      </Lista>
    </Page>
  );
}
