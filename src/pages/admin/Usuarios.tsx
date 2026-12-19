import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Input, Modal, Pill, Separator, Switch, Text, toast } from '@simple-ds/react';
import { Filtros, Linha as LinhaLista, Lista } from '../../components/Lista';
import { AddRegular, LocationRegular } from '@fluentui/react-icons';
import { Page } from '../../components/Page';
import { Painel } from '../../components/Painel';
import { ItensEditor, type ItemEdit } from '../../components/ItensEditor';
import { adminUsuarios, check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { num, numStr, qtd } from '../../lib/format';
import { linkMapa, pegarPosicao } from '../../lib/geo';
import { useAuth } from '../../lib/auth';
import type { Cliente, ClienteInsumo, Insumo, Papel, Profile } from '../../lib/types';

type Perfil = 'admin' | 'repositor' | 'cliente';
const PERFIS: { value: Perfil; label: string; plural: string }[] = [
  { value: 'admin', label: 'Administrador', plural: 'Administradores' },
  { value: 'repositor', label: 'Colaborador', plural: 'Colaboradores' },
  { value: 'cliente', label: 'Cliente', plural: 'Clientes' },
];

interface FormPessoa { id?: string; nome: string; email: string; telefone: string; senha: string; papel: Papel; ativo: boolean }
export interface FormCliente {
  id?: string; nome: string; documento: string; contato: string; telefone: string; email: string; endereco: string;
  observacoes: string; ativo: boolean; coords: string; raio: string; itens: ItemEdit[];
  acesso: { id?: string; email: string; senha: string; ativo: boolean };
}
type Form = { perfil: 'pessoa'; f: FormPessoa } | { perfil: 'cliente'; f: FormCliente };

interface Linha { key: string; perfil: Perfil; nome: string; detalhe: string; ativo: boolean; aviso?: string; abrir: () => void }

const pessoaVazia = (papel: Papel): FormPessoa => ({ nome: '', email: '', telefone: '', senha: '', papel, ativo: true });
const clienteVazio = (): FormCliente => ({ nome: '', documento: '', contato: '', telefone: '', email: '', endereco: '', observacoes: '', ativo: true, coords: '', raio: '200', itens: [], acesso: { email: '', senha: '', ativo: true } });

/** Aceita "-23.5, -46.6" ou um link do Google Maps. */
function parseCoords(s: string): [number, number] | null {
  const m = s.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/) || s.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

export async function salvarClienteForm(f: FormCliente, padrao: ClienteInsumo[]): Promise<string> {
  if (!f.nome.trim()) throw new Error('Informe o nome do cliente');
  const coords = f.coords.trim() ? parseCoords(f.coords) : null;
  if (f.coords.trim() && !coords) throw new Error('Localização inválida. Use "latitude, longitude" ou um link do Google Maps.');
  const a = f.acesso;
  if (!a.id && (a.email.trim() || a.senha) && (!a.email.trim() || a.senha.length < 6)) throw new Error('Para dar acesso ao app, informe e-mail e senha (mín. 6 caracteres)');
  const payload = {
    nome: f.nome.trim(), documento: f.documento.trim() || null, contato: f.contato.trim() || null, telefone: f.telefone.trim() || null,
    email: f.email.trim() || null, endereco: f.endereco.trim() || null, observacoes: f.observacoes.trim() || null, ativo: f.ativo,
    latitude: coords?.[0] ?? null, longitude: coords?.[1] ?? null, raio_checkin_m: Math.max(20, Math.round(num(f.raio) || 200)),
  };
  let id = f.id;
  if (id) check(await supabase.from('clientes').update(payload).eq('id', id));
  else id = (check(await supabase.from('clientes').insert(payload).select('id').single()) as { id: string }).id;
  const itens = f.itens.filter((i) => i.insumo_id && num(i.quantidade) > 0);
  // só mexe na quantidade padrão: estoque e consumo do cliente ficam como estão
  const antes = padrao.filter((p) => p.cliente_id === id && Number(p.quantidade_padrao) > 0 && !itens.some((i) => i.insumo_id === p.insumo_id));
  if (antes.length) check(await supabase.from('cliente_insumos').update({ quantidade_padrao: 0 }).eq('cliente_id', id).in('insumo_id', antes.map((p) => p.insumo_id)));
  if (itens.length) check(await supabase.from('cliente_insumos').upsert(itens.map((i) => ({ cliente_id: id, insumo_id: i.insumo_id, quantidade_padrao: num(i.quantidade) })), { onConflict: 'cliente_id,insumo_id' }));
  if (a.id) {
    await adminUsuarios({ acao: 'atualizar', id: a.id, nome: payload.nome, email: a.email.trim(), senha: a.senha || undefined, ativo: a.ativo && f.ativo, papel: 'cliente', cliente_id: id });
  } else if (a.email.trim()) {
    await adminUsuarios({ acao: 'criar', nome: payload.nome, email: a.email.trim(), senha: a.senha, papel: 'cliente', cliente_id: id, telefone: payload.telefone });
  }
  return id!;
}

export function clienteParaForm(c: Cliente, pessoas: Profile[], padrao: ClienteInsumo[]): FormCliente {
  const login = pessoas.find((p) => p.papel === 'cliente' && p.cliente_id === c.id);
  return {
    id: c.id, nome: c.nome, documento: c.documento || '', contato: c.contato || '', telefone: c.telefone || '', email: c.email || '',
    endereco: c.endereco || '', observacoes: c.observacoes || '', ativo: c.ativo,
    coords: c.latitude != null ? `${c.latitude}, ${c.longitude}` : '', raio: String(c.raio_checkin_m),
    itens: padrao.filter((p) => p.cliente_id === c.id && Number(p.quantidade_padrao) > 0).map((p) => ({ insumo_id: p.insumo_id, quantidade: numStr(p.quantidade_padrao) })),
    acesso: login ? { id: login.id, email: login.email || '', senha: '', ativo: login.ativo } : { email: '', senha: '', ativo: true },
  };
}

/** Painel de edição dos dados do cliente (usado na página do cliente). */
export function EditarClientePainel({ clienteId, onClose, onSaved }: { clienteId: string; onClose: () => void; onSaved: () => void }) {
  const { data } = useData(async () => {
    const [c, p, i, ci] = await Promise.all([
      supabase.from('clientes').select('*').eq('id', clienteId).single(),
      supabase.from('profiles').select('*').eq('cliente_id', clienteId),
      supabase.from('insumos').select('*').order('nome'),
      supabase.from('cliente_insumos').select('*').eq('cliente_id', clienteId),
    ]);
    const padrao = check(ci) as ClienteInsumo[];
    return { form: clienteParaForm(check(c) as Cliente, check(p) as Profile[], padrao), insumos: check(i) as Insumo[], padrao };
  }, [clienteId]);
  const [f, setF] = useState<FormCliente | null>(null);
  const atual = f ?? data?.form ?? null;
  if (!data || !atual) return null;
  return (
    <Painel onClose={onClose} title="Editar dados do cliente"
      primaryLabel="Salvar" onPrimary={async () => { if (await acao(() => salvarClienteForm(atual, data.padrao), 'Cliente salvo')) onSaved(); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <FormClienteCampos f={atual} insumos={data.insumos} novo={false} onPerfil={() => undefined} onChange={setF} />
    </Painel>
  );
}

export default function Usuarios() {
  const { profile: eu } = useAuth();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data, loading, reload } = useData(async () => {
    const [p, c, i, ci] = await Promise.all([
      supabase.from('profiles').select('*').order('nome'),
      supabase.from('clientes').select('*').order('nome'),
      supabase.from('insumos').select('*').order('nome'),
      supabase.from('cliente_insumos').select('*'),
    ]);
    return { pessoas: check(p) as Profile[], clientes: check(c) as Cliente[], insumos: check(i) as Insumo[], padrao: check(ci) as ClienteInsumo[] };
  });
  const [filtro, setFiltro] = useState<Perfil | 'todos'>((params.get('perfil') as Perfil) || 'todos');
  const [busca, setBusca] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [excluir, setExcluir] = useState<Profile | null>(null);

  // atalho "+ Novo" do menu
  useEffect(() => {
    const novo = params.get('novo') as Perfil | null;
    if (!novo) return;
    abrirNovo(novo);
    params.delete('novo'); setParams(params, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function abrirNovo(perfil: Perfil) {
    setForm(perfil === 'cliente' ? { perfil: 'cliente', f: clienteVazio() } : { perfil: 'pessoa', f: pessoaVazia(perfil) });
  }

  const abrirCliente = (c: Cliente) => nav(`/clientes/${c.id}`);

  const linhas = useMemo<Linha[]>(() => {
    if (!data) return [];
    const q = busca.trim().toLowerCase();
    const out: Linha[] = [];
    data.pessoas.filter((p) => p.papel === 'admin' || p.papel === 'repositor').forEach((p) => out.push({
      key: 'p' + p.id, perfil: p.papel as Perfil, nome: p.nome, detalhe: [p.email, p.telefone].filter(Boolean).join(' · '), ativo: p.ativo,
      abrir: () => setForm({ perfil: 'pessoa', f: { id: p.id, nome: p.nome, email: p.email || '', telefone: p.telefone || '', senha: '', papel: p.papel!, ativo: p.ativo } }),
    }));
    data.clientes.forEach((c) => {
      const login = data.pessoas.find((p) => p.papel === 'cliente' && p.cliente_id === c.id);
      out.push({
        key: 'c' + c.id, perfil: 'cliente', nome: c.nome, detalhe: [c.endereco, c.contato].filter(Boolean).join(' · '), ativo: c.ativo,
        aviso: c.latitude == null ? 'Sem localização' : !login ? 'Sem acesso ao app' : undefined,
        abrir: () => abrirCliente(c),
      });
    });
    return out
      .filter((l) => (filtro === 'todos' || l.perfil === filtro) && (!q || (l.nome + ' ' + l.detalhe).toLowerCase().includes(q)))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, filtro, busca]);

  async function salvarPessoa(f: FormPessoa) {
    if (!f.nome.trim() || !f.email.trim()) throw new Error('Informe nome e e-mail');
    if (f.id) {
      await adminUsuarios({ acao: 'atualizar', id: f.id, nome: f.nome.trim(), email: f.email.trim(), telefone: f.telefone.trim(), papel: f.papel, ativo: f.ativo, senha: f.senha || undefined });
    } else {
      if (f.senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
      await adminUsuarios({ acao: 'criar', nome: f.nome.trim(), email: f.email.trim(), telefone: f.telefone.trim(), senha: f.senha, papel: f.papel });
    }
  }

  const contagem = (p: Perfil) => !data ? 0 : p === 'cliente' ? data.clientes.length : data.pessoas.filter((x) => x.papel === p).length;

  return (
    <Page title="Usuários" subtitle="Administradores, colaboradores e clientes num só lugar"
      actions={<Button label="Novo" iconLeft={<AddRegular />} onClick={() => abrirNovo(filtro === 'todos' ? 'repositor' : filtro)} />}>
      <Filtros busca={busca} onBusca={setBusca} rotuloBusca="Buscar por nome, e-mail ou endereço">
        <Pill label="Todos" active={filtro === 'todos'} onClick={() => setFiltro('todos')} />
        {PERFIS.map((p) => <Pill key={p.value} label={`${p.plural} (${contagem(p.value)})`} active={filtro === p.value} onClick={() => setFiltro(p.value)} />)}
      </Filtros>
      <Lista loading={loading} count={linhas.length} vazio="Ninguém encontrado.">
        {linhas.map((l) => (
          <LinhaLista key={l.key} titulo={l.nome} detalhe={l.detalhe || undefined} onClick={l.abrir}
            inicio={<span className={`avatar-ini ${l.perfil}`}>{l.nome.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()}</span>}
            etiquetas={<>
              <Badge size="sm" variant={l.perfil === 'admin' ? 'scheme-color' : 'neutral'} label={PERFIS.find((p) => p.value === l.perfil)!.label} />
              {l.aviso && <Badge size="sm" variant="alert" label={l.aviso} />}
              {!l.ativo && <Badge size="sm" variant="error" label="Inativo" />}
            </>} />
        ))}
      </Lista>

      {form?.perfil === 'pessoa' && (
        <Painel onClose={() => setForm(null)} title={form.f.id ? 'Editar usuário' : 'Novo usuário'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(() => salvarPessoa(form.f), 'Usuário salvo')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}
          tertiaryLabel={form.f.id && form.f.id !== eu?.id ? 'Excluir' : undefined}
          onTertiary={() => { const u = data?.pessoas.find((x) => x.id === form.f.id); if (u) setExcluir(u); }}>
          <FormPessoaCampos f={form.f} souEu={form.f.id === eu?.id} novo={!form.f.id}
            onPerfil={(p) => (p === 'cliente' ? setForm({ perfil: 'cliente', f: { ...clienteVazio(), nome: form.f.nome } }) : setForm({ perfil: 'pessoa', f: { ...form.f, papel: p } }))}
            onChange={(f) => setForm({ perfil: 'pessoa', f })} />
        </Painel>
      )}

      {form?.perfil === 'cliente' && data && (
        <Painel onClose={() => setForm(null)} title={form.f.id ? 'Editar cliente' : 'Novo cliente'}
          primaryLabel="Salvar" onPrimary={async () => { let id = ''; if (await acao(async () => { id = await salvarClienteForm(form.f, data.padrao); }, 'Cliente salvo')) { setForm(null); nav(`/clientes/${id}`); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}>
          <FormClienteCampos f={form.f} insumos={data.insumos} novo={!form.f.id}
            onPerfil={(p) => p !== 'cliente' && setForm({ perfil: 'pessoa', f: { ...pessoaVazia(p), nome: form.f.nome } })}
            onChange={(f) => setForm({ perfil: 'cliente', f })} />
        </Painel>
      )}

      {excluir && (
        <Modal isOpen onClose={() => setExcluir(null)} title="Excluir usuário"
          primaryLabel="Excluir" onPrimary={async () => { if (await acao(() => adminUsuarios({ acao: 'excluir', id: excluir.id }), 'Usuário excluído')) { setExcluir(null); setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setExcluir(null)}>
          <Text as="p" variant="bodyMd">Excluir {excluir.nome} de vez? Para só impedir o acesso, prefira desativar.</Text>
        </Modal>
      )}
    </Page>
  );
}

function SeletorPerfil({ valor, onChange, travado }: { valor: Perfil; onChange: (p: Perfil) => void; travado?: boolean }) {
  return (
    <div className="row">
      {PERFIS.map((p) => <Pill key={p.value} label={p.label} active={valor === p.value} disabled={travado && valor !== p.value} onClick={() => onChange(p.value)} />)}
    </div>
  );
}

function FormPessoaCampos({ f, onChange, onPerfil, souEu, novo }: { f: FormPessoa; onChange: (f: FormPessoa) => void; onPerfil: (p: Perfil) => void; souEu: boolean; novo: boolean }) {
  return (
    <div className="stack">
      <SeletorPerfil valor={f.papel as Perfil} travado={souEu} onChange={(p) => (novo || p !== 'cliente') && onPerfil(p)} />
      <Text as="p" variant="bodySm">{f.papel === 'admin' ? 'Acesso completo: cadastros, estoque, listas, chamados e usuários.' : 'Recebe listas, faz checklist e check-in/out nos clientes.'}</Text>
      <Input label="Nome" value={f.nome} onChange={(e) => onChange({ ...f, nome: e.target.value })} width="fill" required />
      <Input label="E-mail (login)" type="email" value={f.email} onChange={(e) => onChange({ ...f, email: e.target.value })} width="fill" required />
      <Input label="Telefone" value={f.telefone} onChange={(e) => onChange({ ...f, telefone: e.target.value })} width="fill" />
      <Input label={novo ? 'Senha' : 'Nova senha (deixe em branco para manter)'} type="password" value={f.senha}
        onChange={(e) => onChange({ ...f, senha: e.target.value })} width="fill" autoComplete="new-password" hint="Mínimo de 6 caracteres" />
      {!novo && !souEu && <Switch label="Acesso ativo" hint="Desative para bloquear o login sem apagar o histórico" checked={f.ativo} onChange={(v) => onChange({ ...f, ativo: v })} />}
    </div>
  );
}

export function FormClienteCampos({ f, onChange, onPerfil, insumos, novo }: { f: FormCliente; onChange: (f: FormCliente) => void; onPerfil: (p: Perfil) => void; insumos: Insumo[]; novo: boolean }) {
  const [localizando, setLocalizando] = useState(false);
  const c = parseCoords(f.coords);
  async function usarLocalizacao() {
    setLocalizando(true);
    try {
      const p = await pegarPosicao();
      onChange({ ...f, coords: `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` });
      toast.success(`Localização capturada (precisão de ${Math.round(p.precisao)} m)`);
    } catch (e) { toast.error((e as Error).message); } finally { setLocalizando(false); }
  }
  const set = (patch: Partial<FormCliente>) => onChange({ ...f, ...patch });
  return (
    <div className="stack">
      {novo && <SeletorPerfil valor="cliente" onChange={onPerfil} />}
      <Input label="Nome do cliente" value={f.nome} onChange={(e) => set({ nome: e.target.value })} width="fill" required />
      <Input label="CPF/CNPJ (opcional)" value={f.documento} onChange={(e) => set({ documento: e.target.value })} width="fill" />
      <Input label="Pessoa de contato" value={f.contato} onChange={(e) => set({ contato: e.target.value })} width="fill" />
      <Input label="Telefone" value={f.telefone} onChange={(e) => set({ telefone: e.target.value })} width="fill" />
      <Input label="E-mail de contato" value={f.email} onChange={(e) => set({ email: e.target.value })} width="fill" />
      <Input label="Endereço" value={f.endereco} onChange={(e) => set({ endereco: e.target.value })} width="fill" />

      <Separator />
      <Text as="h3" variant="titleSm">Acesso ao app</Text>
      <Text as="p" variant="bodySm">Opcional. Com acesso, o cliente abre chamados de emergência e vê as visitas recebidas.</Text>
      <Input label="E-mail (login)" type="email" value={f.acesso.email} onChange={(e) => set({ acesso: { ...f.acesso, email: e.target.value } })} width="fill" />
      <Input label={f.acesso.id ? 'Nova senha (deixe em branco para manter)' : 'Senha'} type="password" value={f.acesso.senha}
        onChange={(e) => set({ acesso: { ...f.acesso, senha: e.target.value } })} width="fill" autoComplete="new-password" hint="Mínimo de 6 caracteres" />
      {f.acesso.id && <Switch label="Acesso ativo" checked={f.acesso.ativo} onChange={(v) => set({ acesso: { ...f.acesso, ativo: v } })} />}

      <Separator />
      <Text as="h3" variant="titleSm">Localização para check-in</Text>
      <Input label="Latitude, longitude" value={f.coords} onChange={(e) => set({ coords: e.target.value })} width="fill"
        hint="Cole as coordenadas ou um link do Google Maps, ou use a localização atual estando no cliente" />
      <div className="row">
        <Button variant="ghost" label="Usar minha localização" iconLeft={<LocationRegular />} isLoading={localizando} onClick={usarLocalizacao} />
        {c && <a className="link small" href={linkMapa(c[0], c[1])} target="_blank" rel="noreferrer">Ver no mapa</a>}
      </div>
      <Input label="Raio aceito no check-in (metros)" value={f.raio} onChange={(e) => set({ raio: e.target.value })} width="fill" />


      <Separator />
      <Text as="h3" variant="titleSm">Insumos que este cliente recebe</Text>
      <Text as="p" variant="bodySm">Quantidade padrão por abastecimento, usada para montar listas rapidamente.</Text>
      <ItensEditor itens={f.itens} onChange={(itens) => set({ itens })} insumos={insumos} />
      {f.itens.some((i) => i.insumo_id) && (
        <span className="muted small">{f.itens.map((i) => { const x = insumos.find((n) => n.id === i.insumo_id); return x && num(i.quantidade) > 0 ? `${x.nome}: ${qtd(num(i.quantidade), x.unidade)}` : ''; }).filter(Boolean).join(' · ')}</span>
      )}

      <Separator />
      <Input type="textbox" label="Observações" value={f.observacoes} onChange={(e) => set({ observacoes: e.target.value })} width="fill" />
      {!novo && <Switch label="Cliente ativo" checked={f.ativo} onChange={(v) => set({ ativo: v })} />}
    </div>
  );
}

