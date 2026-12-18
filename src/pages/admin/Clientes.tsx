import { useMemo, useState } from 'react';
import { Badge, Button, Card, Drawer, Input, Pill, SearchBar, Separator, Switch, Text } from '@simple-ds/react';
import { AddRegular, LocationRegular } from '@fluentui/react-icons';
import { Empty, Loading, Page } from '../../components/Page';
import { ItensEditor, type ItemEdit } from '../../components/ItensEditor';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { num, numStr, qtd } from '../../lib/format';
import { linkMapa, pegarPosicao } from '../../lib/geo';
import type { Cliente, ClienteInsumo, Insumo } from '../../lib/types';
import { toast } from '@simple-ds/react';

type Form = Omit<Cliente, 'id' | 'latitude' | 'longitude' | 'raio_checkin_m'> & { id?: string; coords: string; raio: string; itens: ItemEdit[] };

const vazio = (): Form => ({ nome: '', documento: '', contato: '', telefone: '', email: '', endereco: '', observacoes: '', ativo: true, coords: '', raio: '200', itens: [] });

/** Aceita "-23.5, -46.6" ou um link do Google Maps. */
function parseCoords(s: string): [number, number] | null {
  const m = s.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/) || s.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

export default function Clientes() {
  const { data, loading, reload } = useData(async () => {
    const [c, i, ci] = await Promise.all([
      supabase.from('clientes').select('*').order('nome'),
      supabase.from('insumos').select('*').order('nome'),
      supabase.from('cliente_insumos').select('*'),
    ]);
    return { clientes: check(c) as Cliente[], insumos: check(i) as Insumo[], padrao: check(ci) as ClienteInsumo[] };
  });
  const [busca, setBusca] = useState('');
  const [inativos, setInativos] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [localizando, setLocalizando] = useState(false);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data?.clientes || []).filter((c) => (inativos || c.ativo) && (!q || [c.nome, c.endereco, c.contato, c.documento].some((v) => (v || '').toLowerCase().includes(q))));
  }, [data, busca, inativos]);

  function editar(c: Cliente) {
    setForm({
      ...c, documento: c.documento || '', contato: c.contato || '', telefone: c.telefone || '', email: c.email || '',
      endereco: c.endereco || '', observacoes: c.observacoes || '',
      coords: c.latitude != null ? `${c.latitude}, ${c.longitude}` : '', raio: String(c.raio_checkin_m),
      itens: (data?.padrao || []).filter((p) => p.cliente_id === c.id).map((p) => ({ insumo_id: p.insumo_id, quantidade: numStr(p.quantidade_padrao) })),
    });
  }

  async function salvar() {
    if (!form) return;
    if (!form.nome.trim()) throw new Error('Informe o nome do cliente');
    const coords = form.coords.trim() ? parseCoords(form.coords) : null;
    if (form.coords.trim() && !coords) throw new Error('Localização inválida. Use "latitude, longitude" ou um link do Google Maps.');
    const payload = {
      nome: form.nome.trim(), documento: form.documento?.trim() || null, contato: form.contato?.trim() || null,
      telefone: form.telefone?.trim() || null, email: form.email?.trim() || null, endereco: form.endereco?.trim() || null,
      observacoes: form.observacoes?.trim() || null, ativo: form.ativo,
      latitude: coords?.[0] ?? null, longitude: coords?.[1] ?? null, raio_checkin_m: Math.max(20, Math.round(num(form.raio) || 200)),
    };
    let id = form.id;
    if (id) check(await supabase.from('clientes').update(payload).eq('id', id));
    else id = (check(await supabase.from('clientes').insert(payload).select('id').single()) as { id: string }).id;
    const itens = form.itens.filter((i) => i.insumo_id && num(i.quantidade) > 0);
    check(await supabase.from('cliente_insumos').delete().eq('cliente_id', id));
    if (itens.length) check(await supabase.from('cliente_insumos').insert(itens.map((i) => ({ cliente_id: id, insumo_id: i.insumo_id, quantidade_padrao: num(i.quantidade) }))));
  }

  async function usarLocalizacao() {
    if (!form) return;
    setLocalizando(true);
    try {
      const p = await pegarPosicao();
      setForm({ ...form, coords: `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` });
      toast.success(`Localização capturada (precisão de ${Math.round(p.precisao)} m)`);
    } catch (e) { toast.error((e as Error).message); } finally { setLocalizando(false); }
  }

  const nomeInsumo = (id: string) => data?.insumos.find((i) => i.id === id);

  return (
    <Page title="Clientes" subtitle="Pontos atendidos, localização para check-in e insumos que recebem"
      actions={<Button label="Novo cliente" iconLeft={<AddRegular />} onClick={() => setForm(vazio())} />}>
      <div className="row" style={{ marginBottom: 16 }}>
        <div className="grow" style={{ maxWidth: 420 }}><SearchBar value={busca} onChange={setBusca} label="Buscar cliente" size="md" /></div>
        <Pill label="Mostrar inativos" active={inativos} onClick={() => setInativos((v) => !v)} />
      </div>
      {loading && !data ? <Loading /> : !lista.length ? <Empty>Nenhum cliente encontrado.</Empty> : (
        <div className="cards">
          {lista.map((c) => {
            const padrao = (data?.padrao || []).filter((p) => p.cliente_id === c.id);
            return (
              <Card key={c.id} bordered hoverable onClick={() => editar(c)}>
                <Card.Header title={c.nome} subtitle={c.endereco || undefined}
                  right={!c.ativo ? <Badge label="Inativo" size="sm" /> : c.latitude == null ? <Badge label="Sem localização" variant="alert" size="sm" /> : undefined} />
                <Card.Body>
                  <div className="stack-sm small">
                    {(c.contato || c.telefone) && <div className="muted">{[c.contato, c.telefone].filter(Boolean).join(' · ')}</div>}
                    {padrao.length ? (
                      <div>{padrao.map((p) => { const i = nomeInsumo(p.insumo_id); return i ? `${i.nome}: ${qtd(p.quantidade_padrao, i.unidade)}` : ''; }).filter(Boolean).join(' · ')}</div>
                    ) : <div className="muted">Sem insumos padrão cadastrados</div>}
                  </div>
                </Card.Body>
              </Card>
            );
          })}
        </div>
      )}

      {form && (
        <Drawer isOpen onClose={() => setForm(null)} title={form.id ? 'Editar cliente' : 'Novo cliente'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Cliente salvo')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}>
          <div className="stack">
            <Input label="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} width="fill" required />
            <Input label="CPF/CNPJ (opcional)" value={form.documento || ''} onChange={(e) => setForm({ ...form, documento: e.target.value })} width="fill" />
            <Input label="Pessoa de contato" value={form.contato || ''} onChange={(e) => setForm({ ...form, contato: e.target.value })} width="fill" />
            <Input label="Telefone" value={form.telefone || ''} onChange={(e) => setForm({ ...form, telefone: e.target.value })} width="fill" />
            <Input label="E-mail" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} width="fill" />
            <Input label="Endereço" value={form.endereco || ''} onChange={(e) => setForm({ ...form, endereco: e.target.value })} width="fill" />
            <Separator />
            <Text as="h3" variant="titleSm">Localização para check-in</Text>
            <Input label="Latitude, longitude" value={form.coords} onChange={(e) => setForm({ ...form, coords: e.target.value })} width="fill"
              hint="Cole as coordenadas ou um link do Google Maps, ou use a localização atual estando no cliente" />
            <div className="row">
              <Button variant="ghost" label="Usar minha localização" iconLeft={<LocationRegular />} isLoading={localizando} onClick={usarLocalizacao} />
              {parseCoords(form.coords) && <a className="link small" href={linkMapa(...parseCoords(form.coords)!)} target="_blank" rel="noreferrer">Ver no mapa</a>}
            </div>
            <Input label="Raio aceito no check-in (metros)" value={form.raio} onChange={(e) => setForm({ ...form, raio: e.target.value })} width="fill" />
            <Separator />
            <Text as="h3" variant="titleSm">Insumos que este cliente recebe</Text>
            <Text as="p" variant="bodySm" color="inherit">Quantidade padrão por abastecimento. Usada para montar listas rapidamente.</Text>
            <ItensEditor itens={form.itens} onChange={(itens) => setForm({ ...form, itens })} insumos={data?.insumos || []} />
            <Separator />
            <Input type="textbox" label="Observações" value={form.observacoes || ''} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} width="fill" />
            {form.id && <Switch label="Cliente ativo" checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })} />}
          </div>
        </Drawer>
      )}
    </Page>
  );
}
