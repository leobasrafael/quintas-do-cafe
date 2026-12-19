import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, IconButton, Input, Modal, Pill, Select, Switch, Text } from '@simple-ds/react';
import { AddRegular, EditRegular, GridRegular } from '@fluentui/react-icons';
import { check, supabase } from '../lib/supabase';
import { acao, useData } from '../lib/useData';
import { CONTRATOS, dataBR, dataISO, num, numStr } from '../lib/format';
import type { ClienteMaquina, Contrato, MaquinaModelo } from '../lib/types';

type Form = { id?: string; modelo_id: string | null; contrato: Contrato; patrimonio: string; numero_serie: string; valor_mensal: string; data_instalacao: string; observacoes: string; ativo: boolean };
const vazio = (): Form => ({ modelo_id: null, contrato: 'comodato', patrimonio: '', numero_serie: '', valor_mensal: '', data_instalacao: '', observacoes: '', ativo: true });

/** Máquinas vinculadas ao cliente, com o tipo de contrato. */
export function MaquinasCliente({ clienteId }: { clienteId: string }) {
  const nav = useNavigate();
  const { data, reload } = useData(async () => {
    const [cm, mm] = await Promise.all([
      supabase.from('cliente_maquinas').select('*').eq('cliente_id', clienteId).order('created_at'),
      supabase.from('maquina_modelos').select('*').order('nome'),
    ]);
    return { maquinas: check(cm) as ClienteMaquina[], modelos: check(mm) as MaquinaModelo[] };
  }, [clienteId]);
  const [form, setForm] = useState<Form | null>(null);

  async function salvar() {
    if (!form?.modelo_id) throw new Error('Escolha o modelo da máquina');
    if (form.data_instalacao.trim() && !dataISO(form.data_instalacao)) throw new Error('Data de instalação inválida (use dd/mm/aaaa)');
    const valor = form.valor_mensal.trim() ? num(form.valor_mensal) : null;
    if (valor != null && Number.isNaN(valor)) throw new Error('Valor mensal inválido');
    const payload = {
      cliente_id: clienteId, modelo_id: form.modelo_id, contrato: form.contrato, patrimonio: form.patrimonio.trim() || null,
      numero_serie: form.numero_serie.trim() || null, valor_mensal: form.contrato === 'locacao' ? valor : null,
      data_instalacao: dataISO(form.data_instalacao), observacoes: form.observacoes.trim() || null, ativo: form.ativo,
    };
    if (form.id) check(await supabase.from('cliente_maquinas').update(payload).eq('id', form.id));
    else check(await supabase.from('cliente_maquinas').insert(payload));
  }

  const modelo = (id: string) => data?.modelos.find((m) => m.id === id);
  return (
    <div className="stack-sm">
      {!data ? <span className="muted small">Carregando…</span> : !data.maquinas.length
        ? <Text as="p" variant="bodySm">Nenhuma máquina vinculada.</Text>
        : data.maquinas.map((m) => {
          const mo = modelo(m.modelo_id);
          return (
            <div className="maq-card" key={m.id} style={{ opacity: m.ativo ? 1 : 0.55 }}>
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{mo?.nome ?? 'Modelo removido'}</div>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <Badge size="sm" variant={m.contrato === 'locacao' ? 'scheme-color' : 'neutral'} label={m.contrato === 'locacao' ? 'Locação' : 'Comodato'} />
                  <Badge size="sm" label={mo?.tipo === 'snacks' ? 'Snacks' : 'Café'} />
                  {!m.ativo && <Badge size="sm" variant="error" label="Retirada" />}
                  {m.patrimonio && <span className="muted small">Patr. {m.patrimonio}</span>}
                </div>
              </div>
              <IconButton icon={<GridRegular />} aria-label={mo?.tipo === 'snacks' ? 'Molas e produtos' : 'Canisters'} variant="neutral" onClick={() => nav(`/maquinas/instalada/${m.id}`)} />
              <IconButton icon={<EditRegular />} aria-label="Editar vínculo" variant="neutral" onClick={() => setForm({
                id: m.id, modelo_id: m.modelo_id, contrato: m.contrato, patrimonio: m.patrimonio || '', numero_serie: m.numero_serie || '',
                valor_mensal: numStr(m.valor_mensal), data_instalacao: dataBR(m.data_instalacao), observacoes: m.observacoes || '', ativo: m.ativo })} />
            </div>
          );
        })}
      <div><Button variant="link" label="Vincular máquina" iconLeft={<AddRegular />} onClick={() => setForm(vazio())} /></div>
      {data && !data.modelos.length && <span className="muted small">Cadastre primeiro um modelo em Máquinas.</span>}

      {form && data && (
        <Modal isOpen onClose={() => setForm(null)} title={form.id ? 'Editar máquina do cliente' : 'Vincular máquina'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Máquina salva')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}>
          <div className="stack">
            <Select trigger="input" label="Modelo" width="fill" searchable
              options={data.modelos.filter((m) => m.ativo || m.id === form.modelo_id).map((m) => ({ label: `${m.nome} (${m.tipo === 'cafe' ? 'café' : 'snacks'})`, value: m.id }))}
              value={form.modelo_id} onChange={(v) => setForm({ ...form, modelo_id: (v as string) || null })} />
            <div>
              <Text as="p" variant="bodySm">Contrato</Text>
              <div className="row" style={{ marginTop: 6 }}>
                {CONTRATOS.map((c) => <Pill key={c.value} label={c.label} active={form.contrato === c.value} onClick={() => setForm({ ...form, contrato: c.value as Contrato })} />)}
              </div>
            </div>
            {form.contrato === 'locacao' && <Input label="Valor mensal da locação (R$)" value={form.valor_mensal} onChange={(e) => setForm({ ...form, valor_mensal: e.target.value })} width="fill" />}
            <div className="form-grid">
              <Input label="Patrimônio" value={form.patrimonio} onChange={(e) => setForm({ ...form, patrimonio: e.target.value })} width="fill" />
              <Input label="Número de série" value={form.numero_serie} onChange={(e) => setForm({ ...form, numero_serie: e.target.value })} width="fill" />
            </div>
            <Input label="Data de instalação" type="date" value={form.data_instalacao} onChange={(e) => setForm({ ...form, data_instalacao: e.target.value })} width="fill" />
            <Input type="textbox" label="Observações" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} width="fill" />
            {form.id && <Switch label="Máquina no cliente" hint="Desligue quando a máquina for retirada" checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })} />}
          </div>
        </Modal>
      )}
    </div>
  );
}
