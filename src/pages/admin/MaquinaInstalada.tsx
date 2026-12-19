import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, Modal, Select, Switch, Text } from '@simple-ds/react';
import { ArrowLeftRegular } from '@fluentui/react-icons';
import { Loading, Page } from '../../components/Page';
import { GradeCanisters, GradeMolas, type Visual } from '../../components/GradeMolas';
import { slotParaEdit } from './Maquinas';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useAuth } from '../../lib/auth';
import { data as fmtData, qtd } from '../../lib/format';
import type { ClienteMaquina, ClienteMaquinaSlot, Insumo, MaquinaModelo, MaquinaSlot } from '../../lib/types';

/** Máquina instalada no cliente: planograma (produto por mola) e molas com defeito. */
export default function MaquinaInstalada() {
  const { id } = useParams();
  const nav = useNavigate();
  const { profile } = useAuth();
  const admin = profile?.papel === 'admin';
  const { data, loading, reload } = useData(async () => {
    const cm = check(await supabase.from('cliente_maquinas').select('*, clientes(nome), maquina_modelos(*)').eq('id', id!).single()) as ClienteMaquina & { clientes: { nome: string }; maquina_modelos: MaquinaModelo };
    const [s, o, i] = await Promise.all([
      supabase.from('maquina_slots').select('*').eq('modelo_id', cm.modelo_id).order('ordem'),
      supabase.from('cliente_maquina_slots').select('*').eq('cliente_maquina_id', cm.id),
      supabase.from('insumos').select('*').order('nome'),
    ]);
    return { cm, slots: check(s) as MaquinaSlot[], over: check(o) as ClienteMaquinaSlot[], insumos: check(i) as Insumo[] };
  }, [id]);
  const [mola, setMola] = useState<string | null>(null);
  const [edit, setEdit] = useState<Visual>({ insumo_id: null, defeito: false });

  const slots = useMemo(() => (data?.slots || []).map(slotParaEdit), [data]);
  const visual = useMemo(() => {
    const v: Record<string, Visual> = {};
    (data?.over || []).forEach((o) => { v[o.slot_id] = { insumo_id: o.insumo_id, defeito: o.defeito }; });
    return v;
  }, [data]);
  const resumo = useMemo(() => {
    const m = new Map<string, number>();
    slots.forEach((s) => {
      const v = visual[s.key];
      const iid = v?.insumo_id ?? s.insumo_id;
      if (iid && !v?.defeito) m.set(iid, (m.get(iid) ?? 0) + Number(s.capacidade || 0));
    });
    return [...m.entries()].map(([iid, c]) => ({ ins: data?.insumos.find((i) => i.id === iid), c })).filter((x) => x.ins).sort((a, b) => a.ins!.nome.localeCompare(b.ins!.nome));
  }, [slots, visual, data]);

  if (loading && !data) return <Loading />;
  if (!data) return null;
  const { cm } = data;
  const snacks = cm.maquina_modelos.tipo === 'snacks';
  const sel = slots.find((s) => s.key === mola);
  const abrir = admin ? (s: { key: string; insumo_id: string | null }) => {
    setEdit({ insumo_id: visual[s.key]?.insumo_id ?? s.insumo_id, defeito: !!visual[s.key]?.defeito });
    setMola(s.key);
  } : undefined;

  async function salvar() {
    check(await supabase.from('cliente_maquina_slots').upsert({ cliente_maquina_id: cm.id, slot_id: mola, insumo_id: edit.insumo_id, defeito: !!edit.defeito }));
  }

  return (
    <Page title={`${cm.maquina_modelos.nome} · ${cm.clientes.nome}`}
      subtitle={<span className="row" style={{ gap: 6 }}>
        <Badge size="sm" variant="scheme-color" label={cm.contrato === 'locacao' ? 'Locação' : 'Comodato'} />
        {cm.patrimonio && <span>Patrimônio {cm.patrimonio}</span>}
        {cm.data_instalacao && <span>· instalada em {fmtData(cm.data_instalacao)}</span>}
      </span>}
      actions={<Button variant="ghost" label="Voltar" iconLeft={<ArrowLeftRegular />} onClick={() => nav(-1)} />}>
      <div className="stack">
        <Card bordered>
          <Card.Header title={snacks ? 'Molas desta máquina' : 'Canisters desta máquina'} />
          <Card.Body>
            {!slots.length ? <Text as="p" variant="bodySm">O modelo ainda não tem {snacks ? 'molas' : 'canisters'} configurados.</Text> : snacks
              ? <GradeMolas slots={slots} insumos={data.insumos} visual={visual} selecionada={mola} onClickMola={abrir} />
              : <GradeCanisters slots={slots} insumos={data.insumos} visual={visual} onClick={abrir} />}
            {admin && slots.length > 0 && <div style={{ marginTop: 8 }}><Text as="p" variant="bodySm">Toque {snacks ? 'numa mola' : 'num canister'} para trocar o produto ou marcar defeito.</Text></div>}
          </Card.Body>
        </Card>
        {resumo.length > 0 && (
          <Card bordered>
            <Card.Header title="Para abastecer cheia" />
            <Card.Body>
              <div className="resumo-grid">{resumo.map(({ ins, c }) => (
                <div className="resumo-item" key={ins!.id}><span>{ins!.nome}</span><span>{qtd(c, ins!.unidade)}</span></div>
              ))}</div>
            </Card.Body>
          </Card>
        )}
      </div>

      {sel && admin && (
        <Modal isOpen onClose={() => setMola(null)} title={snacks ? `Mola ${sel.posicao}` : sel.posicao}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Salvo')) { setMola(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setMola(null)}>
          <div className="stack">
            <Text as="p" variant="bodySm">Capacidade: {Number(sel.capacidade)}{snacks ? ' itens' : ''}</Text>
            <Select trigger="input" label="Produto" width="fill" searchable options={data.insumos.filter((i) => i.ativo).map((i) => ({ label: `${i.nome} (${i.unidade})`, value: i.id }))}
              value={edit.insumo_id} onChange={(v) => setEdit({ ...edit, insumo_id: (v as string) || null })} />
            <Switch label="Com defeito" hint="Não conta na capacidade nem no abastecimento" checked={!!edit.defeito} onChange={(v) => setEdit({ ...edit, defeito: v })} />
          </div>
        </Modal>
      )}
    </Page>
  );
}
