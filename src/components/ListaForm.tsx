import { useState } from 'react';
import { Alert, Button, Input, Pill, Select, Separator, Text } from '@simple-ds/react';
import { Painel } from './Painel';
import { ItensEditor, type ItemEdit } from './ItensEditor';
import { check, supabase } from '../lib/supabase';
import { acao } from '../lib/useData';
import { dataISO, num, numStr, pct, qtd } from '../lib/format';
import type { Cliente, ClienteEstoque, ClienteInsumo, EstoqueColaborador, Insumo, Lista, ListaItem, Profile } from '../lib/types';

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


const arred = (n: number, unidade: string) => (unidade === 'un' ? Math.ceil(n) : Math.ceil(n * 100) / 100);

export function ListaForm({ inicial, insumos, clientes, repositores, padrao, noCliente = [], porColaborador = [], contratos = [], sugerir, onClose, onSaved }: {
  inicial: ListaFormData; insumos: Insumo[]; clientes: Pick<Cliente, 'id' | 'nome'>[]; repositores: Profile[]; padrao: ClienteInsumo[];
  noCliente?: ClienteEstoque[]; porColaborador?: EstoqueColaborador[]; contratos?: { cliente_id: string; contrato: string; ativo: boolean }[]; sugerir?: boolean;
  onClose: () => void; onSaved: (id: string) => void;
}) {
  const [f, setF] = useState<ListaFormData>(() => (sugerir && inicial.cliente_id ? { ...inicial, itens: sugestaoCliente(inicial.cliente_id) } : inicial));

  function sugestaoCliente(clienteId: string): ItemEdit[] {
    return noCliente.filter((c) => c.cliente_id === clienteId && Number(c.sugestao_envio) > 0).flatMap((c) => {
      const ins = insumos.find((i) => i.id === c.insumo_id);
      return ins?.ativo ? [{ insumo_id: c.insumo_id, quantidade: numStr(arred(Number(c.sugestao_envio), ins.unidade)) }] : [];
    });
  }
  const juntaItens = (novos: ItemEdit[]) => setF((x) => ({ ...x, itens: [...x.itens.filter((i) => i.insumo_id && !novos.some((n) => n.insumo_id === i.insumo_id)), ...novos] }));
  function sugerirCompra() {
    juntaItens(insumos.filter((i) => i.ativo && Number(i.estoque_minimo) > 0 && Number(i.estoque_atual) <= Number(i.estoque_minimo))
      .map((i) => ({ insumo_id: i.id, quantidade: numStr(arred(Math.max(2 * Number(i.estoque_minimo) - Number(i.estoque_atual), Number(i.estoque_minimo)), i.unidade)) })));
  }

  const comColab = (insumoId: string) => Number(porColaborador.find((e) => e.colaborador_id === f.repositor_id && e.insumo_id === insumoId)?.quantidade ?? 0);
  function dica(insumoId: string, quantidade: string) {
    const ins = insumos.find((i) => i.id === insumoId);
    if (!ins) return undefined;
    const u = ins.unidade;
    if (f.tipo === 'compra') return `No depósito: ${qtd(ins.estoque_atual, u)} · mínimo ${qtd(ins.estoque_minimo, u)}`;
    const partes: string[] = [];
    const c = noCliente.find((x) => x.cliente_id === f.cliente_id && x.insumo_id === insumoId);
    if (c) partes.push(`No cliente: ${qtd(c.estoque_estimado, u)}${c.capacidade ? ` de ${qtd(c.capacidade, u)} (${pct(c.percentual)})` : ''}`);
    const colab = f.repositor_id ? comColab(insumoId) : 0;
    const disp = Number(ins.estoque_atual) + Math.max(0, colab);
    partes.push(`Disponível: ${qtd(ins.estoque_atual, u)} no depósito${f.repositor_id ? ` + ${qtd(colab, u)} com o colaborador` : ''}`);
    const n = num(quantidade);
    if (n > disp) partes.push(`⚠ faltam ${qtd(Math.round((n - disp) * 1000) / 1000, u)}`);
    return partes.join(' · ');
  }

  function usarPadrao() {
    const itens = padrao.filter((p) => p.cliente_id === f.cliente_id && Number(p.quantidade_padrao) > 0).map((p) => ({ insumo_id: p.insumo_id, quantidade: numStr(p.quantidade_padrao) }));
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

  const maqsCliente = contratos.filter((c) => c.cliente_id === f.cliente_id && c.ativo);
  const soLocacao = f.tipo === 'reposicao' && maqsCliente.length > 0 && maqsCliente.every((c) => c.contrato === 'locacao');
  const temPadrao = !!f.cliente_id && padrao.some((p) => p.cliente_id === f.cliente_id && Number(p.quantidade_padrao) > 0);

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
        {soLocacao && <Alert variant="alert" message="Este cliente só tem máquina em locação: o insumo é por conta dele e o colaborador não vê essa máquina." />}
        <Select trigger="input" label="Colaborador responsável" width="fill" searchable
          options={repositores.map((r) => ({ label: r.nome || r.email || '', value: r.id }))}
          value={f.repositor_id} onChange={(v) => setF({ ...f, repositor_id: (v as string) || null })} />
        <Input label="Data prevista" type="date" value={f.data_prevista} onChange={(e) => setF({ ...f, data_prevista: e.target.value })} width="fill" />
        <Separator />
        <div className="row-between">
          <Text as="h3" variant="titleSm">Itens</Text>
          <div className="row" style={{ gap: 4 }}>
            {f.tipo === 'reposicao' && f.cliente_id && noCliente.some((c) => c.cliente_id === f.cliente_id && Number(c.sugestao_envio) > 0) &&
              <Button variant="link" label="Completar até a capacidade" onClick={() => juntaItens(sugestaoCliente(f.cliente_id!))} />}
            {f.tipo === 'reposicao' && temPadrao && <Button variant="link" label="Usar quantidade padrão" onClick={usarPadrao} />}
            {f.tipo === 'compra' && <Button variant="link" label="Sugerir o que está abaixo do mínimo" onClick={sugerirCompra} />}
          </div>
        </div>
        <Text as="p" variant="bodySm">{f.tipo === 'compra' ? 'Escolha cada item e quanto comprar.' : 'Escolha cada item e quanto enviar. Embaixo de cada item aparece quanto o cliente tem e quanto há disponível.'}</Text>
        <ItensEditor itens={f.itens} onChange={(itens) => setF({ ...f, itens })} insumos={insumos} dica={dica} />
        <Separator />
        <Input type="textbox" label="Observações para o colaborador" value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} width="fill" />
      </div>
    </Painel>
  );
}
