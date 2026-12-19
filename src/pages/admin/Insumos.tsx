import { useMemo, useState } from 'react';
import { Badge, Button, Input, Pill, SearchBar, Select, Separator, Switch, Table, Text } from '@simple-ds/react';
import { AddRegular } from '@fluentui/react-icons';
import { Painel } from '../../components/Painel';
import { Page } from '../../components/Page';
import { check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { useNovo } from '../../lib/useNovo';
import { num, numStr, qtd, UNIDADES } from '../../lib/format';
import type { Insumo, Unidade } from '../../lib/types';

type Form = {
  id?: string; nome: string; unidade: Unidade; categoria: string; embalagem: string; conteudo_embalagem: string;
  consumo_dose: string; estoque_minimo: string; estoque_inicial: string; observacoes: string; ativo: boolean;
};
const vazio: Form = { nome: '', unidade: 'kg', categoria: '', embalagem: '', conteudo_embalagem: '', consumo_dose: '', estoque_minimo: '0', estoque_inicial: '0', observacoes: '', ativo: true };

const opcional = (s: string, campo: string) => {
  if (!s.trim()) return null;
  const n = num(s);
  if (Number.isNaN(n) || n < 0) throw new Error(`${campo} inválido`);
  return n;
};

/** Cadastro de insumos: nome, unidade e volumetria. O saldo fica na tela Estoque. */
export default function Insumos() {
  const { data, loading, reload } = useData(async () => check(await supabase.from('insumos').select('*').order('nome')) as Insumo[]);
  const [busca, setBusca] = useState('');
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  useNovo(() => setForm({ ...vazio }));

  const linhas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data || []).filter((i) => (mostrarInativos || i.ativo) &&
      (!q || i.nome.toLowerCase().includes(q) || (i.categoria || '').toLowerCase().includes(q)));
  }, [data, busca, mostrarInativos]);

  async function salvar() {
    if (!form) return;
    if (!form.nome.trim()) throw new Error('Informe o nome do insumo');
    const minimo = opcional(form.estoque_minimo, 'Estoque mínimo') ?? 0;
    const payload = {
      nome: form.nome.trim(), unidade: form.unidade, categoria: form.categoria.trim() || null,
      embalagem: form.embalagem.trim() || null, conteudo_embalagem: opcional(form.conteudo_embalagem, 'Conteúdo da embalagem'),
      consumo_dose: opcional(form.consumo_dose, 'Consumo por dose'),
      estoque_minimo: minimo, observacoes: form.observacoes.trim() || null, ativo: form.ativo,
    };
    if (form.id) {
      check(await supabase.from('insumos').update(payload).eq('id', form.id));
    } else {
      const novo = check(await supabase.from('insumos').insert(payload).select().single()) as Insumo;
      const inicial = opcional(form.estoque_inicial, 'Estoque inicial') ?? 0;
      if (inicial > 0) check(await supabase.from('movimentacoes').insert({ insumo_id: novo.id, tipo: 'entrada', quantidade: inicial, observacao: 'Estoque inicial' }));
    }
  }

  const u = form?.unidade ?? 'un';
  return (
    <Page title="Insumos" subtitle="Cadastro dos insumos, unidade e volumetria. Saldos e movimentações ficam em Estoque."
      actions={<Button label="Novo insumo" iconLeft={<AddRegular />} onClick={() => setForm({ ...vazio })} />}>
      <Table bordered loading={loading} keyField="id" hoverable
        onRowClick={(r: any) => setForm({
          id: r.id, nome: r.nome, unidade: r.unidade, categoria: r.categoria || '', embalagem: r.embalagem || '',
          conteudo_embalagem: numStr(r.conteudo_embalagem), consumo_dose: numStr(r.consumo_dose), estoque_minimo: numStr(r.estoque_minimo),
          estoque_inicial: '0', observacoes: r.observacoes || '', ativo: r.ativo })}
        header={<Table.Header
          title={<SearchBar value={busca} onChange={setBusca} label="Buscar insumo" size="md" />}
          filters={<Pill label="Mostrar inativos" active={mostrarInativos} onClick={() => setMostrarInativos((v) => !v)} />} />}
        columns={[
          { key: 'nome', title: 'Insumo', sortable: (a: any, b: any) => a.nome.localeCompare(b.nome), render: (_, r: any) => (
            <div><div style={{ fontWeight: 600 }}>{r.nome}</div>{r.categoria && <div className="muted small">{r.categoria}</div>}</div>) },
          { key: 'unidade', title: 'Unidade' },
          { key: 'embalagem', title: 'Embalagem', render: (_, r: any) => r.conteudo_embalagem ? `${r.embalagem || 'Embalagem'} de ${qtd(r.conteudo_embalagem, r.unidade)}` : <span className="muted">—</span> },
          { key: 'consumo_dose', title: 'Consumo por dose', align: 'end', render: (_, r: any) => r.consumo_dose ? qtd(r.consumo_dose, r.unidade) : <span className="muted">—</span> },
          { key: 'ativo', title: 'Situação', render: (_, r: any) => r.ativo ? <Badge label="Ativo" variant="success" size="sm" /> : <Badge label="Inativo" size="sm" /> },
        ]}
        rows={linhas as any}
      />

      {form && (
        <Painel onClose={() => setForm(null)} title={form.id ? 'Editar insumo' : 'Novo insumo'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Insumo salvo')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}>
          <div className="stack">
            <Input label="Nome do insumo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} width="fill" required />
            <Select trigger="input" label="Unidade de medida" width="fill" clearable={false} options={UNIDADES}
              value={form.unidade} onChange={(v) => setForm({ ...form, unidade: (v as Unidade) || 'un' })} />
            <Input label="Categoria (opcional)" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} width="fill" hint="Ex.: Café, Leite, Snacks, Descartáveis" />
            <Separator />
            <Text as="h3" variant="titleSm">Volumetria</Text>
            <Text as="p" variant="bodySm">Usada para estimar o consumo nos clientes e avisar quando o estoque deles estiver acabando.</Text>
            <div className="form-grid">
              <Input label="Embalagem (opcional)" value={form.embalagem} onChange={(e) => setForm({ ...form, embalagem: e.target.value })} width="fill" hint="Ex.: Pacote, Caixa, Fardo" />
              <Input label={`Conteúdo da embalagem (${u})`} value={form.conteudo_embalagem} onChange={(e) => setForm({ ...form, conteudo_embalagem: e.target.value })} width="fill" hint={`Ex.: 1 para pacote de 1 ${u}`} />
            </div>
            <Input label={`Consumo por dose (${u})`} value={form.consumo_dose} onChange={(e) => setForm({ ...form, consumo_dose: e.target.value })} width="fill"
              hint={u === 'kg' ? 'Ex.: 0,007 (7 g de café por dose)' : u === 'l' ? 'Ex.: 0,05 (50 ml por dose)' : u === 'un' ? 'Ex.: 1 (um copo por dose)' : 'Quanto cada dose ou uso consome'} />
            <Separator />
            <Input label={`Estoque mínimo no depósito (${u})`} value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} width="fill" />
            {!form.id && <Input label={`Estoque inicial (${u})`} value={form.estoque_inicial} onChange={(e) => setForm({ ...form, estoque_inicial: e.target.value })} width="fill" />}
            <Input type="textbox" label="Observações" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} width="fill" />
            {form.id && <Switch label="Insumo ativo" checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })} />}
          </div>
        </Painel>
      )}
    </Page>
  );
}
