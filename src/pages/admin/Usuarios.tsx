import { useMemo, useState } from 'react';
import { Badge, Button, Drawer, Input, Modal, Pill, Select, Switch, Table, Text } from '@simple-ds/react';
import { AddRegular } from '@fluentui/react-icons';
import { Page } from '../../components/Page';
import { adminUsuarios, check, supabase } from '../../lib/supabase';
import { acao, useData } from '../../lib/useData';
import { PAPEIS } from '../../lib/format';
import { useAuth } from '../../lib/auth';
import type { Cliente, Papel, Profile } from '../../lib/types';

type Form = { id?: string; nome: string; email: string; telefone: string; senha: string; papel: Papel; cliente_id: string | null; ativo: boolean };

export default function Usuarios() {
  const { profile: eu } = useAuth();
  const { data, loading, reload } = useData(async () => {
    const [p, c] = await Promise.all([
      supabase.from('profiles').select('*').order('nome'),
      supabase.from('clientes').select('id, nome').order('nome'),
    ]);
    return { usuarios: check(p) as Profile[], clientes: check(c) as Pick<Cliente, 'id' | 'nome'>[] };
  });
  const [filtro, setFiltro] = useState<Papel | 'todos'>('todos');
  const [form, setForm] = useState<Form | null>(null);
  const [excluir, setExcluir] = useState<Profile | null>(null);

  const linhas = useMemo(() => (data?.usuarios || []).filter((u) => filtro === 'todos' || u.papel === filtro), [data, filtro]);
  const nomeCliente = (id: string | null) => data?.clientes.find((c) => c.id === id)?.nome;

  async function salvar() {
    if (!form) return;
    if (!form.nome.trim() || !form.email.trim()) throw new Error('Informe nome e e-mail');
    if (form.papel === 'cliente' && !form.cliente_id) throw new Error('Selecione o cliente deste usuário');
    if (form.id) {
      await adminUsuarios({ acao: 'atualizar', id: form.id, nome: form.nome.trim(), email: form.email.trim(), telefone: form.telefone.trim(),
        papel: form.papel, cliente_id: form.cliente_id, ativo: form.ativo, senha: form.senha || undefined });
    } else {
      if (form.senha.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres');
      await adminUsuarios({ acao: 'criar', nome: form.nome.trim(), email: form.email.trim(), telefone: form.telefone.trim(), senha: form.senha, papel: form.papel, cliente_id: form.cliente_id });
    }
  }

  return (
    <Page title="Usuários" subtitle="Quem pode acessar o app: administradores, colaboradores e clientes"
      actions={<Button label="Novo usuário" iconLeft={<AddRegular />} onClick={() => setForm({ nome: '', email: '', telefone: '', senha: '', papel: 'repositor', cliente_id: null, ativo: true })} />}>
      <div className="row" style={{ marginBottom: 16 }}>
        <Pill label="Todos" active={filtro === 'todos'} onClick={() => setFiltro('todos')} />
        {([['admin', 'Administradores'], ['repositor', 'Colaboradores'], ['cliente', 'Clientes']] as const).map(([v, l]) => <Pill key={v} label={l} active={filtro === v} onClick={() => setFiltro(v)} />)}
      </div>
      <Table bordered loading={loading} keyField="id" hoverable
        onRowClick={(u: any) => setForm({ id: u.id, nome: u.nome, email: u.email || '', telefone: u.telefone || '', senha: '', papel: u.papel || 'repositor', cliente_id: u.cliente_id, ativo: u.ativo })}
        columns={[
          { key: 'nome', title: 'Nome', render: (_, u: any) => <div><div style={{ fontWeight: 600 }}>{u.nome}</div><div className="muted small">{u.email}</div></div> },
          { key: 'papel', title: 'Papel', render: (_, u: any) => (
            <div className="stack-sm">
              <Badge size="sm" variant={u.papel === 'admin' ? 'scheme-color' : 'neutral'} label={PAPEIS.find((p) => p.value === u.papel)?.label || 'Sem papel'} />
              {u.papel === 'cliente' && <span className="muted small">{nomeCliente(u.cliente_id)}</span>}
            </div>) },
          { key: 'telefone', title: 'Telefone', render: (v) => (v as string) || '—' },
          { key: 'ativo', title: 'Acesso', render: (v) => v ? <Badge size="sm" variant="success" label="Ativo" /> : <Badge size="sm" variant="error" label="Bloqueado" /> },
        ]}
        rows={linhas as any}
      />

      {form && (
        <Drawer isOpen onClose={() => setForm(null)} title={form.id ? 'Editar usuário' : 'Novo usuário'}
          primaryLabel="Salvar" onPrimary={async () => { if (await acao(salvar, 'Usuário salvo')) { setForm(null); reload(); } }}
          secondaryLabel="Cancelar" onSecondary={() => setForm(null)}
          tertiaryLabel={form.id && form.id !== eu?.id ? 'Excluir' : undefined}
          onTertiary={() => { const u = data?.usuarios.find((x) => x.id === form.id); if (u) setExcluir(u); }}>
          <div className="stack">
            <Input label="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} width="fill" required />
            <Input label="E-mail (login)" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} width="fill" required />
            <Input label="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} width="fill" />
            <Input label={form.id ? 'Nova senha (deixe em branco para manter)' : 'Senha'} type="password" value={form.senha}
              onChange={(e) => setForm({ ...form, senha: e.target.value })} width="fill" autoComplete="new-password" hint="Mínimo de 6 caracteres" />
            <Select trigger="input" label="Papel" width="fill" clearable={false} options={PAPEIS} value={form.papel}
              onChange={(v) => setForm({ ...form, papel: (v as Papel) || 'repositor' })} disabled={form.id === eu?.id} />
            {form.papel === 'cliente' && (
              <Select trigger="input" label="Cliente vinculado" width="fill" searchable options={(data?.clientes || []).map((c) => ({ label: c.nome, value: c.id }))}
                value={form.cliente_id} onChange={(v) => setForm({ ...form, cliente_id: (v as string) || null })} />
            )}
            {form.papel === 'cliente' && <Text as="p" variant="bodySm">O cliente só vê e abre chamados do ponto vinculado.</Text>}
            {form.id && form.id !== eu?.id && <Switch label="Acesso ativo" hint="Desative para bloquear o login sem apagar o histórico" checked={form.ativo} onChange={(v) => setForm({ ...form, ativo: v })} />}
          </div>
        </Drawer>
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
