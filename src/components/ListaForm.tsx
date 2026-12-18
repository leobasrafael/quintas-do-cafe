import { useState } from 'react';
import { Button, Input, Pill, Select, Separator, Text } from '@simple-ds/react';
import { Painel } from './Painel';
import { ItensEditor, type ItemEdit } from './ItensEditor';
import { check, supabase } from '../lib/supabase';
import { acao } from '../lib/useData';
import { num, numStr } from '../lib/format';
import type { Cliente, ClienteInsumo, Insumo, Lista, ListaItem, Profile } from '../lib/types';

export interface ListaFormData {
  id?: string; titulo: string; tipo: 'reposicao' | 'compra'; cliente_id: string | null; repositor_id: string | null;
  data_prevista: string; observacoes: string; chamado_id?: string | null; itens: ItemEdit[];
}

export const listaVazia = (): ListaFormData => ({ titulo: '', tipo: 'reposicao', cliente_id: null, repositor_id: null, data_prevista: '', observacoes: '', itens: [] });

export const listaParaForm = (l: Lista, itens: ListaItem[]): ListaFormData => ({
  id: l.id, titulo: l.titulo, tipo: l.tipo, cliente_id: l.cliente_id, repositor_id: l.repositor_id,
  data_prevista: l.data_prevista ? l.data_prevista.split('-').reverse().join('/') : '', observacoes: l.observacoes || '', chamado_id: l.chamado_id,
  itens: itens.map((i) => ({ insumo_id: i.insumo_id, quantidade: numStr(i.quantidade) })),
});

const dataISO = (s: string) => {
  const m = s.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

export function ListaForm({ inicial, insumos, clientes, repositores, padrao, onClose, onSaved }: {
  inicial: ListaFormData; insumos: Insumo[]; clientes: Pick<Cliente, 'id' | 'nome'>[]; repositores: Profile[]; padrao: ClienteInsumo[];
  onClose: () => void; onSaved: (id: string) => void;
}) {
  const [f, setF] = useState<ListaFormData>(inicial);

  function usarPadrao() {
    const itens = padrao.filter((p) => p.cliente_id === f.cliente_id).map((p) => ({ insumo_id: p.insumo_id, quantidade: numStr(p.quantidade_padrao) }));
    const existentes = f.itens.filter((i) => i.insumo_id && !itens.some((n) => n.insumo_id === i.insumo_id));
    setF({ ...f, itens: [...existentes, ...itens] });
  }

  async function salvar(): Promise<string> {
    const cliente = clientes.find((c) => c.id === f.cliente_id);
    const titulo = f.titulo.trim() || (f.tipo === 'compra' ? 'Compra' : `Reposição${cliente ? ' ' + cliente.nome : ''}`);
    if (f.data_prevista.trim() && !dataISO(f.data_prevista)) throw new Error('Data prevista inválida (use dd/mm/aaaa)');
    const itens = f.itens.filter((i) => i.insumo_id);
    if (!itens.length) throw new Error('Adicione pelo menos um insumo');
    if (itens.some((i) => !(num(i.quantidade) > 0))) throw new Error('Informe quantidades maiores que zero');
    const payload = {
      titulo, tipo: f.tipo, cliente_id: f.cliente_id, repositor_id: f.repositor_id,
      data_prevista: dataISO(f.data_prevista), observacoes: f.observacoes.trim() || null, chamado_id: f.chamado_id ?? null,
    };
    let id = f.id;
    if (id) check(await supabase.from('listas').update(payload).eq('id', id));
    else id = (check(await supabase.from('listas').insert(payload).select('id').single()) as { id: string }).id;

    // sincroniza itens: atualiza quantidades, insere novos e remove os retirados
    const atuais = check(await supabase.from('lista_itens').select('id, insumo_id, quantidade').eq('lista_id', id)) as Pick<ListaItem, 'id' | 'insumo_id' | 'quantidade'>[];
    const remover = atuais.filter((a) => !itens.some((i) => i.insumo_id === a.insumo_id)).map((a) => a.id);
    if (remover.length) {
      check(await supabase.from('movimentacoes').delete().in('lista_item_id', remover));
      check(await supabase.from('lista_itens').delete().in('id', remover));
    }
    for (const it of itens) {
      const existente = atuais.find((a) => a.insumo_id === it.insumo_id);
      if (existente) {
        if (Number(existente.quantidade) !== num(it.quantidade)) check(await supabase.from('lista_itens').update({ quantidade: num(it.quantidade) }).eq('id', existente.id));
      } else {
        check(await supabase.from('lista_itens').insert({ lista_id: id, insumo_id: it.insumo_id, quantidade: num(it.quantidade) }));
      }
    }
    return id!;
  }

  const temPadrao = !!f.cliente_id && padrao.some((p) => p.cliente_id === f.cliente_id);

  return (
    <Painel onClose={onClose} title={f.id ? 'Editar lista' : 'Nova lista'}
      primaryLabel="Salvar lista" onPrimary={async () => { let id = ''; if (await acao(async () => { id = await salvar(); }, 'Lista salva')) onSaved(id); }}
      secondaryLabel="Cancelar" onSecondary={onClose}>
      <div className="stack">
        <div className="row">
          <Pill label="Reposição no cliente" active={f.tipo === 'reposicao'} onClick={() => setF({ ...f, tipo: 'reposicao' })} />
          <Pill label="Compra para o estoque" active={f.tipo === 'compra'} onClick={() => setF({ ...f, tipo: 'compra' })} />
        </div>
        <Text as="p" variant="bodySm">
          {f.tipo === 'reposicao'
            ? 'Itens marcados como OK pelo colaborador saem do estoque e ficam registrados para o cliente.'
            : 'Itens marcados como OK pelo colaborador entram no estoque.'}
        </Text>
        <Input label="Título (opcional)" value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} width="fill" hint="Se vazio, usamos o tipo e o nome do cliente" />
        <Select trigger="input" label={f.tipo === 'compra' ? 'Cliente (opcional)' : 'Cliente'} width="fill" searchable options={clientes.map((c) => ({ label: c.nome, value: c.id }))}
          value={f.cliente_id} onChange={(v) => setF({ ...f, cliente_id: (v as string) || null })} />
        <Select trigger="input" label="Colaborador responsável" width="fill" searchable
          options={repositores.map((r) => ({ label: r.nome || r.email || '', value: r.id }))}
          value={f.repositor_id} onChange={(v) => setF({ ...f, repositor_id: (v as string) || null })} />
        <Input label="Data prevista" type="date" value={f.data_prevista} onChange={(e) => setF({ ...f, data_prevista: e.target.value })} width="fill" />
        <Separator />
        <div className="row-between">
          <Text as="h3" variant="titleSm">Itens</Text>
          {temPadrao && <Button variant="link" label="Usar insumos padrão do cliente" onClick={usarPadrao} />}
        </div>
        <ItensEditor itens={f.itens} onChange={(itens) => setF({ ...f, itens })} insumos={insumos} />
        <Separator />
        <Input type="textbox" label="Observações para o colaborador" value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} width="fill" />
      </div>
    </Painel>
  );
}
