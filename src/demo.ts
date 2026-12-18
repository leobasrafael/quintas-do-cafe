// Modo demonstração: dados de exemplo em memória, sem Supabase. Usado só no build "demo" (artefato de visualização).
const agora = Date.now();
const iso = (minAtras: number) => new Date(agora - minAtras * 60000).toISOString();
const hoje = new Date().toISOString().slice(0, 10);

const perfis = {
  admin: { id: 'u-admin', nome: 'Rafael', email: 'admin@demo', telefone: null, papel: 'admin', cliente_id: null, ativo: true, created_at: iso(9999) },
  colaborador: { id: 'u-ana', nome: 'Ana Colaboradora', email: 'colaborador1@teste.com', telefone: '(11) 98888-0001', papel: 'repositor', cliente_id: null, ativo: true, created_at: iso(9999) },
  cliente: { id: 'u-cli1', nome: 'Padaria Pão Quente', email: 'cliente1@teste.com', telefone: null, papel: 'cliente', cliente_id: 'c1', ativo: true, created_at: iso(9999) },
};
export type PerfilDemo = keyof typeof perfis;

const colab = [
  perfis.colaborador,
  { ...perfis.colaborador, id: 'u-bruno', nome: 'Bruno Colaborador', email: 'colaborador2@teste.com' },
  { ...perfis.colaborador, id: 'u-carla', nome: 'Carla Colaboradora', email: 'colaborador3@teste.com' },
];
const clientes = [
  ['c1', 'Padaria Pão Quente', 'Rua Augusta, 1500 - Consolação', 'Marcos', -23.5558, -46.662],
  ['c2', 'Escritório Paulista Tower', 'Av. Paulista, 1000 - Bela Vista', 'Juliana', -23.5649, -46.6522],
  ['c3', 'Academia Força Total', 'Rua Funchal, 200 - Vila Olímpia', 'Ricardo', -23.5945, -46.6896],
  ['c4', 'Clínica Bem Estar', 'Rua Teodoro Sampaio, 800 - Pinheiros', 'Fernanda', null, null],
  ['c5', 'Coworking Centro', 'Rua XV de Novembro, 50 - Centro', 'Paulo', -23.5469, -46.6345],
].map(([id, nome, endereco, contato, lat, lng]) => ({ id, nome, documento: null, contato, telefone: '(11) 3333-0000', email: null, endereco, latitude: lat, longitude: lng, raio_checkin_m: 200, observacoes: null, ativo: true }));

const insumos = [
  ['i1', 'Café em grãos', 'kg', 'Café', 3, 5], ['i2', 'Leite em pó', 'kg', 'Leite', 12.5, 4], ['i3', 'Chocolate em pó', 'kg', 'Solúveis', 0, 2],
  ['i4', 'Copos 180 ml', 'un', 'Descartáveis', 1500, 500], ['i5', 'Açúcar sachê', 'un', 'Açúcar', 2400, 1000], ['i6', 'Água mineral 500 ml', 'un', 'Bebidas', 96, 48],
].map(([id, nome, unidade, categoria, estoque_atual, estoque_minimo]) => ({ id, nome, unidade, categoria, estoque_atual, estoque_minimo, observacoes: null, ativo: true }));
const ins = (id: string) => insumos.find((i) => i.id === id)!;
const cli = (id: string) => clientes.find((c) => c.id === id)!;
const pessoa = (id: string) => [perfis.admin, ...colab, perfis.cliente].find((p) => p.id === id)!;

const itens: any[] = [
  { id: 'li1', lista_id: 'l1', insumo_id: 'i1', quantidade: 2, quantidade_atendida: 2, status: 'ok', observacao: null, atualizado_em: iso(20) },
  { id: 'li2', lista_id: 'l1', insumo_id: 'i2', quantidade: 1.5, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li3', lista_id: 'l1', insumo_id: 'i3', quantidade: 1, quantidade_atendida: null, status: 'nao_encontrado', observacao: 'Em falta no depósito', atualizado_em: iso(15) },
  { id: 'li4', lista_id: 'l1', insumo_id: 'i4', quantidade: 300, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li5', lista_id: 'l2', insumo_id: 'i1', quantidade: 3, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li6', lista_id: 'l2', insumo_id: 'i6', quantidade: 24, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li7', lista_id: 'l3', insumo_id: 'i5', quantidade: 500, quantidade_atendida: 500, status: 'ok', observacao: null, atualizado_em: iso(1500) },
];
const listas: any[] = [
  { id: 'l1', titulo: 'Reposição Padaria Pão Quente', tipo: 'reposicao', cliente_id: 'c1', repositor_id: 'u-ana', status: 'em_andamento', data_prevista: hoje, observacoes: 'Entrar pela porta dos fundos', chamado_id: null, created_at: iso(300), iniciada_em: iso(25), concluida_em: null },
  { id: 'l2', titulo: 'Reposição Escritório Paulista Tower', tipo: 'reposicao', cliente_id: 'c2', repositor_id: 'u-ana', status: 'pendente', data_prevista: hoje, observacoes: null, chamado_id: null, created_at: iso(200), iniciada_em: null, concluida_em: null },
  { id: 'l3', titulo: 'Reposição Coworking Centro', tipo: 'reposicao', cliente_id: 'c5', repositor_id: 'u-bruno', status: 'concluida', data_prevista: hoje, observacoes: null, chamado_id: null, created_at: iso(3000), iniciada_em: iso(1600), concluida_em: iso(1500) },
];
const visitas: any[] = [
  { id: 'v1', repositor_id: 'u-ana', cliente_id: 'c1', lista_id: 'l1', checkin_em: iso(25), checkin_lat: -23.5561, checkin_lng: -46.6622, checkin_distancia_m: 38, checkin_no_local: true, checkout_em: null, checkout_lat: null, checkout_lng: null, checkout_distancia_m: null, observacoes: null },
  { id: 'v2', repositor_id: 'u-bruno', cliente_id: 'c5', lista_id: 'l3', checkin_em: iso(1600), checkin_lat: -23.547, checkin_lng: -46.6346, checkin_distancia_m: 12, checkin_no_local: true, checkout_em: iso(1500), checkout_lat: null, checkout_lng: null, checkout_distancia_m: 15, observacoes: null },
];
const chamItens: any[] = [{ id: 'ci1', chamado_id: 'ch1', insumo_id: 'i1', descricao: null, quantidade: 2 }, { id: 'ci2', chamado_id: 'ch2', insumo_id: 'i6', descricao: null, quantidade: 24 }];
const chamados: any[] = [
  { id: 'ch1', cliente_id: 'c1', aberto_por: 'u-cli1', descricao: 'Acabou o café da máquina 2', status: 'aberto', repositor_id: null, resposta: null, created_at: iso(40), resolvido_em: null },
  { id: 'ch2', cliente_id: 'c3', aberto_por: null, descricao: 'Água acabando para a aula das 18h', status: 'em_atendimento', repositor_id: 'u-ana', resposta: 'A Ana passa aí até as 17h', created_at: iso(90), resolvido_em: null },
];
const padrao = [{ cliente_id: 'c1', insumo_id: 'i1', quantidade_padrao: 2 }, { cliente_id: 'c1', insumo_id: 'i4', quantidade_padrao: 300 }, { cliente_id: 'c2', insumo_id: 'i6', quantidade_padrao: 24 }];

// Linhas já com os relacionamentos que as telas pedem no select
function tabela(nome: string): any[] {
  switch (nome) {
    case 'profiles': return [perfis.admin, ...colab, perfis.cliente];
    case 'insumos': return insumos;
    case 'clientes': return clientes;
    case 'cliente_insumos': return padrao;
    case 'movimentacoes': return [
      { id: 'm1', insumo_id: 'i1', tipo: 'entrada', quantidade: 10, cliente_id: null, lista_item_id: null, observacao: 'Compra semanal', usuario_id: 'u-admin', created_at: iso(5000), clientes: null, profiles: { nome: 'Rafael' } },
      { id: 'm2', insumo_id: 'i1', tipo: 'saida', quantidade: 2, cliente_id: 'c1', lista_item_id: 'li1', observacao: 'Lista: Reposição Padaria Pão Quente', usuario_id: 'u-ana', created_at: iso(20), clientes: { nome: 'Padaria Pão Quente' }, profiles: { nome: 'Ana Colaboradora' } },
    ];
    case 'lista_itens': return itens.map((i) => ({ ...i, insumos: ins(i.insumo_id), listas: { titulo: listas.find((l) => l.id === i.lista_id)?.titulo, profiles: { nome: pessoa(listas.find((l) => l.id === i.lista_id)?.repositor_id)?.nome } } }));
    case 'listas': return listas.map((l) => ({ ...l, clientes: l.cliente_id ? cli(l.cliente_id) : null, profiles: l.repositor_id ? { nome: pessoa(l.repositor_id).nome } : null, lista_itens: itens.filter((i) => i.lista_id === l.id) }));
    case 'visitas': return visitas.map((v) => ({ ...v, clientes: { nome: cli(v.cliente_id).nome }, profiles: { nome: pessoa(v.repositor_id).nome }, listas: v.lista_id ? { titulo: listas.find((l) => l.id === v.lista_id)?.titulo } : null }));
    case 'chamados': return chamados.map((c) => ({ ...c, clientes: cli(c.cliente_id), profiles: c.repositor_id ? { nome: pessoa(c.repositor_id).nome } : null, chamado_itens: chamItens.filter((i) => i.chamado_id === c.id).map((i) => ({ ...i, insumos: ins(i.insumo_id) })) }));
    case 'chamado_itens': return chamItens;
  }
  return [];
}
const fonte: Record<string, any[]> = { listas, lista_itens: itens, visitas, chamados, insumos, clientes };

function filtra(rows: any[], url: URL) {
  for (const [k, v] of url.searchParams) {
    if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(k) || k.includes('.')) continue;
    if (v.startsWith('eq.')) rows = rows.filter((r) => r[k] === undefined || String(r[k]) === v.slice(3));
    else if (v === 'is.null') rows = rows.filter((r) => r[k] == null);
    else if (v.startsWith('in.(')) { const s = v.slice(4, -1).split(',').map((x) => x.replace(/"/g, '')); rows = rows.filter((r) => s.includes(String(r[k]))); }
  }
  return rows;
}

const resp = (body: unknown, extra: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json', ...extra } });

export function criaDemo(perfil: PerfilDemo) {
  const eu = perfis[perfil];
  const storage = new Map<string, string>();
  const exp = Math.floor(Date.now() / 1000) + 36000;
  storage.set('sb-demo-auth-token', JSON.stringify({ access_token: 'demo', token_type: 'bearer', expires_in: 36000, expires_at: exp, refresh_token: 'demo', user: { id: eu.id, email: eu.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } }));

  const fetchDemo = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const metodo = (init?.method || 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    const m = url.pathname.match(/\/rest\/v1\/(rpc\/)?([a-z_]+)/);
    if (!m) return resp({});
    const corpo = init?.body ? JSON.parse(String(init.body)) : {};
    if (m[1]) {
      if (m[2] === 'existe_admin') return resp(true);
      if (m[2] === 'fazer_checkin') {
        const v = { id: 'v' + Date.now(), repositor_id: eu.id, cliente_id: corpo.p_cliente_id, lista_id: corpo.p_lista_id, checkin_em: new Date().toISOString(), checkin_lat: corpo.p_lat, checkin_lng: corpo.p_lng, checkin_distancia_m: 24, checkin_no_local: true, checkout_em: null };
        visitas.unshift(v); return resp(v);
      }
      if (m[2] === 'fazer_checkout') { const v = visitas.find((x) => x.id === corpo.p_visita_id); if (v) v.checkout_em = new Date().toISOString(); return resp(v); }
      if (m[2] === 'concluir_lista' || m[2] === 'iniciar_lista') {
        const l = listas.find((x) => x.id === corpo.p_lista_id);
        if (l) { l.status = m[2] === 'concluir_lista' ? 'concluida' : 'em_andamento'; if (m[2] === 'concluir_lista') l.concluida_em = new Date().toISOString(); }
        return resp(l);
      }
      if (m[2] === 'abrir_chamado') {
        const ch = { id: 'ch' + Date.now(), cliente_id: corpo.p_cliente_id || eu.cliente_id, aberto_por: eu.id, descricao: corpo.p_descricao, status: 'aberto', repositor_id: null, resposta: null, created_at: new Date().toISOString(), resolvido_em: null };
        chamados.unshift(ch);
        (corpo.p_itens || []).forEach((i: any, n: number) => chamItens.push({ id: ch.id + n, chamado_id: ch.id, insumo_id: i.insumo_id, descricao: null, quantidade: i.quantidade }));
        return resp(ch);
      }
      return resp({});
    }
    const nome = m[2];
    if (metodo === 'PATCH') {
      filtra(fonte[nome] || [], url).forEach((r) => Object.assign(r, corpo, nome === 'lista_itens' ? { atualizado_em: new Date().toISOString(), quantidade_atendida: corpo.status === 'ok' ? corpo.quantidade_atendida ?? r.quantidade : null } : {}));
      return resp([]);
    }
    if (metodo === 'POST') {
      const novos = (Array.isArray(corpo) ? corpo : [corpo]).map((r: any) => ({ id: nome[0] + Date.now() + Math.random().toString(36).slice(2, 6), created_at: new Date().toISOString(), status: nome === 'listas' ? 'pendente' : undefined, ...r }));
      fonte[nome]?.push(...novos);
      const obj = (headers.get('Accept') || '').includes('vnd.pgrst.object');
      return resp(obj ? novos[0] : novos);
    }
    if (metodo === 'DELETE') return resp([]);
    const rows = filtra(tabela(nome), url);
    const obj = (headers.get('Accept') || '').includes('vnd.pgrst.object');
    return resp(obj ? (rows[0] ?? null) : rows, { 'Content-Range': `0-${Math.max(rows.length - 1, 0)}/${rows.length}` });
  };

  return {
    fetch: fetchDemo as typeof fetch,
    storage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => { storage.set(k, v); }, removeItem: (k: string) => { storage.delete(k); } },
  };
}

export const perfilDemo = (): PerfilDemo => {
  const h = location.hash.replace('#', '');
  return h === 'colaborador' || h === 'cliente' ? h : 'admin';
};
