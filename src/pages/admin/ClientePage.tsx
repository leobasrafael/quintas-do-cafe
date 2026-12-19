import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button } from '@simple-ds/react';
import { ClipboardTaskListLtrRegular, EditRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import { Linha, Lista } from '../../components/Lista';
import { MaquinasCliente } from '../../components/MaquinasCliente';
import { ConfigCliente, Nivel } from './Estoque';
import { EditarClientePainel } from './Usuarios';
import { check, supabase } from '../../lib/supabase';
import { useData } from '../../lib/useData';
import { data as fmtData, dataHora, duracao, numStr, qtd, STATUS_CHAMADO, STATUS_LISTA } from '../../lib/format';
import { linkMapa } from '../../lib/geo';
import type { Cliente, ClienteEstoque, Insumo, StatusChamado, StatusLista } from '../../lib/types';

/** Tudo de um cliente numa página: estoque, máquinas, listas, chamados e visitas. */
export default function ClientePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data, loading, reload } = useData(async () => {
    const [c, e, i, l, ch, v, login] = await Promise.all([
      supabase.from('clientes').select('*').eq('id', id!).single(),
      supabase.from('v_cliente_estoque').select('*').eq('cliente_id', id!),
      supabase.from('insumos').select('*'),
      supabase.from('listas').select('id, titulo, tipo, status, data_prevista, created_at, profiles:repositor_id(nome)').eq('cliente_id', id!).order('created_at', { ascending: false }).limit(5),
      supabase.from('chamados').select('id, descricao, status, created_at').eq('cliente_id', id!).order('created_at', { ascending: false }).limit(5),
      supabase.from('visitas').select('id, checkin_em, checkout_em, checkin_no_local, profiles:repositor_id(nome)').eq('cliente_id', id!).order('checkin_em', { ascending: false }).limit(5),
      supabase.from('profiles').select('id, ativo').eq('cliente_id', id!).eq('papel', 'cliente').maybeSingle(),
    ]);
    const insumos = check(i) as Insumo[];
    const estoque = (check(e) as ClienteEstoque[]).map((x) => ({ ...x, insumo: insumos.find((n) => n.id === x.insumo_id)! }))
      .filter((x) => x.insumo).sort((a, b) => Number(a.percentual ?? 9) - Number(b.percentual ?? 9));
    return {
      cliente: check(c) as Cliente, estoque, listas: check(l) as any[], chamados: check(ch) as any[], visitas: check(v) as any[],
      login: (login.data as { id: string; ativo: boolean } | null),
    };
  }, [id]);
  const [editar, setEditar] = useState(false);
  const [cfg, setCfg] = useState<(ClienteEstoque & { insumo: Insumo; cliente: string }) | null>(null);

  if (loading && !data) return <Loading />;
  if (!data) return null;
  const { cliente: c } = data;
  const alertas = data.estoque.filter((x) => x.alerta).length;

  return (
    <Page back="/usuarios?perfil=cliente" title={c.nome}
      subtitle={<>
        {c.endereco && <>{c.latitude != null ? <a className="link" href={linkMapa(c.latitude, c.longitude!)} target="_blank" rel="noreferrer">{c.endereco}</a> : c.endereco}<br /></>}
        {[c.contato, c.telefone].filter(Boolean).join(' · ')}
      </>}
      actions={<>
        <Button variant="ghost" label="Editar dados" iconLeft={<EditRegular />} onClick={() => setEditar(true)} />
        <Button label="Nova reposição" iconLeft={<ClipboardTaskListLtrRegular />} onClick={() => nav(`/listas?novo=1&cliente=${c.id}`)} />
      </>}>
      <div className="chips" style={{ marginBottom: 8 }}>
        {!c.ativo && <Badge variant="error" label="Cliente inativo" />}
        {alertas > 0 ? <Badge variant="error" label={`${alertas} insumo(s) perto do fim`} /> : <Badge variant="success" label="Estoque em dia" />}
        <Badge variant={data.login?.ativo ? 'success' : 'neutral'} label={data.login ? (data.login.ativo ? 'Acessa o app' : 'Acesso bloqueado') : 'Sem acesso ao app'} />
        {c.latitude == null && <Badge variant="alert" label="Sem localização para check-in" />}
      </div>

      <div className="secao-titulo"><h2>Estoque no cliente</h2></div>
      <Lista count={data.estoque.length} vazio="Sem insumos ainda. Vincule uma máquina abaixo ou defina os insumos padrão em Editar dados.">
        {data.estoque.map((x) => (
          <Linha key={x.insumo_id} titulo={x.insumo.nome}
            detalhe={<>{qtd(x.estoque_estimado, x.insumo.unidade)}{x.capacidade ? ` de ${qtd(x.capacidade, x.insumo.unidade)}` : ''}
              {x.consumo_dia ? ` · ${qtd(Math.round(x.consumo_dia * 1000) / 1000, x.insumo.unidade)}/dia` : ' · consumo não informado'}
              {x.dias_restantes != null ? ` · dura ~${numStr(Number(x.dias_restantes))} dias` : ''}</>}
            extra={<div style={{ maxWidth: 260, marginTop: 4 }}><Nivel c={x} /></div>}
            onClick={() => setCfg({ ...x, cliente: c.nome })} />
        ))}
      </Lista>

      <div className="secao-titulo"><h2>Máquinas</h2></div>
      <div className="lista" style={{ padding: 12 }}><MaquinasCliente clienteId={c.id} /></div>

      <div className="secao-titulo"><h2>Listas</h2><Button variant="link" label="Ver todas" onClick={() => nav('/listas')} /></div>
      <Lista count={data.listas.length} vazio="Nenhuma lista para este cliente.">
        {data.listas.map((l) => (
          <Linha key={l.id} titulo={l.titulo} detalhe={`${l.profiles?.nome ?? 'Não delegada'}${l.data_prevista ? ` · ${fmtData(l.data_prevista)}` : ''}`}
            etiquetas={<Badge size="sm" variant={STATUS_LISTA[l.status as StatusLista].variant} label={STATUS_LISTA[l.status as StatusLista].label} />}
            onClick={() => nav(`/listas/${l.id}`)} />
        ))}
      </Lista>

      <div className="secao-titulo"><h2>Chamados</h2><Button variant="link" label="Ver todos" onClick={() => nav('/chamados')} /></div>
      <Lista count={data.chamados.length} vazio="Nenhum chamado deste cliente.">
        {data.chamados.map((ch) => (
          <Linha key={ch.id} titulo={ch.descricao || 'Chamado'} detalhe={dataHora(ch.created_at)}
            etiquetas={<Badge size="sm" variant={STATUS_CHAMADO[ch.status as StatusChamado].variant} label={STATUS_CHAMADO[ch.status as StatusChamado].label} />}
            onClick={() => nav('/chamados')} />
        ))}
      </Lista>

      <div className="secao-titulo"><h2>Visitas</h2><Button variant="link" label="Ver todas" onClick={() => nav('/visitas')} /></div>
      <Lista count={data.visitas.length} vazio="Nenhuma visita registrada.">
        {data.visitas.map((v) => (
          <Linha key={v.id} titulo={v.profiles?.nome ?? 'Colaborador'}
            detalhe={`${dataHora(v.checkin_em)}${v.checkout_em ? ` · ${duracao(v.checkin_em, v.checkout_em)} no cliente` : ''}`}
            etiquetas={!v.checkout_em ? <Badge size="sm" variant="scheme-color" label="No cliente agora" /> : v.checkin_no_local === false ? <Badge size="sm" variant="alert" label="Fora do raio" /> : undefined} />
        ))}
      </Lista>

      {editar && <EditarClientePainel clienteId={c.id} onClose={() => setEditar(false)} onSaved={() => { setEditar(false); reload(); }} />}
      {cfg && <ConfigCliente c={cfg} onClose={() => setCfg(null)} onDone={() => { setCfg(null); reload(); }} />}
    </Page>
  );
}
