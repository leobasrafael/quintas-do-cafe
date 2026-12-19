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
].map(([id, nome, unidade, categoria, estoque_atual, estoque_minimo]) => ({ id, nome, unidade, categoria, estoque_atual, estoque_minimo, observacoes: null, ativo: true, embalagem: null as string | null, conteudo_embalagem: null as number | null, consumo_dose: null as number | null }));
Object.assign(insumos[0], { embalagem: 'Pacote', conteudo_embalagem: 1, consumo_dose: 0.007 });
Object.assign(insumos[1], { embalagem: 'Pacote', conteudo_embalagem: 1, consumo_dose: 0.01 });
Object.assign(insumos[2], { consumo_dose: 0.02 });
Object.assign(insumos[3], { embalagem: 'Pacote', conteudo_embalagem: 100, consumo_dose: 1 });
const SNACKS = ['Ruffles tradicional', 'Doritos', 'Ruffles Salsa', 'Cheetos lua', 'Ovinho Amendoim', 'Cheetos Onda', 'Torcida Bacon', 'Stikadinho', 'Suflair', 'Kitkat', 'Twix', 'Mentos', 'Nutella B Ready', 'Snickers', 'Bis cx', 'Mini Oreo', 'Ana Maria', 'Coca Cola', 'Guaraná Antarctica', 'Coca Zero', 'Fanta'];
SNACKS.forEach((nome, n) => insumos.push({ id: 's' + n, nome, unidade: 'un', categoria: 'Snacks', estoque_atual: 40 + n, estoque_minimo: 12, observacoes: null, ativo: true, embalagem: 'Caixa', conteudo_embalagem: 12, consumo_dose: 1 }));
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
  { id: 'li8', lista_id: 'l2', insumo_id: 's0', quantidade: 13, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li9', lista_id: 'l2', insumo_id: 's8', quantidade: 9, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li10', lista_id: 'l4', insumo_id: 'i3', quantidade: 4, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li11', lista_id: 'l4', insumo_id: 'i1', quantidade: 10, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li12', lista_id: 'l4', insumo_id: 's0', quantidade: 24, quantidade_atendida: null, status: 'pendente', observacao: null, atualizado_em: iso(60) },
  { id: 'li7', lista_id: 'l3', insumo_id: 'i5', quantidade: 500, quantidade_atendida: 500, status: 'ok', observacao: null, atualizado_em: iso(1500) },
];
const listas: any[] = [
  { id: 'l1', titulo: 'Reposição Padaria Pão Quente', tipo: 'reposicao', cliente_id: 'c1', repositor_id: 'u-ana', status: 'em_andamento', data_prevista: hoje, observacoes: 'Entrar pela porta dos fundos', chamado_id: null, created_at: iso(300), iniciada_em: iso(25), concluida_em: null },
  { id: 'l2', titulo: 'Reposição Escritório Paulista Tower', tipo: 'reposicao', cliente_id: 'c2', repositor_id: 'u-ana', status: 'pendente', data_prevista: hoje, observacoes: null, chamado_id: null, created_at: iso(200), iniciada_em: null, concluida_em: null },
  { id: 'l4', titulo: 'Compra semanal no atacado', tipo: 'compra', cliente_id: null, repositor_id: 'u-ana', status: 'pendente', data_prevista: hoje, observacoes: 'Pedir nota fiscal', chamado_id: null, created_at: iso(100), iniciada_em: null, concluida_em: null },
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
const padrao: any[] = [{ cliente_id: 'c1', insumo_id: 'i1', quantidade_padrao: 2 }, { cliente_id: 'c1', insumo_id: 'i4', quantidade_padrao: 300 }, { cliente_id: 'c2', insumo_id: 'i6', quantidade_padrao: 24 }];

// Máquinas: um modelo de café e um de molas parecido com o organizador do Rafael
const modelos: any[] = [
  { id: 'm1', nome: 'Saeco Phedra', fabricante: 'Saeco', tipo: 'cafe', observacoes: null, ativo: true, created_at: iso(9000) },
  { id: 'm2', nome: 'Mola 6 bandejas', fabricante: null, tipo: 'snacks', observacoes: null, ativo: true, created_at: iso(9000) },
];
const slots: any[] = [];
let ordem = 0;
[['Café', 'i1', 2], ['Leite em pó', 'i2', 1], ['Chocolate', 'i3', 1.5], ['Copos', 'i4', 300], ['Açúcar', 'i5', 400]].forEach(([posicao, insumo_id, capacidade]) =>
  slots.push({ id: 'cs' + ordem, modelo_id: 'm1', posicao, insumo_id, capacidade, ordem: ordem++, bandeja: null, coluna: null, largura: 1 }));
const bandeja = (b: number, molas: [number, number, string | null, string?][]) => {
  let c = 0;
  molas.forEach(([largura, capacidade, insumo_id, posicao]) => {
    slots.push({ id: `sl${b}${c}`, modelo_id: 'm2', posicao: posicao ?? `${b}${c + largura - 1}`, insumo_id, capacidade, ordem: ordem++, bandeja: b, coluna: c, largura });
    c += largura;
  });
};
bandeja(1, [[2, 7, 's0'], [2, 7, 's1'], [2, 7, 's2'], [2, 7, 's3']]);
bandeja(2, [[2, 7, 's4'], [2, 7, 's5'], [2, 7, null], [2, 7, 's6']]);
bandeja(3, [[1, 6, 's7', '30'], [1, 6, null, '31'], [1, 11, 's8', '32'], [1, 11, 's9', '33'], [1, 14, 's10', '34'], [1, 14, 's11', '35'], [1, 17, 's12', '36'], [1, 17, 's13', '37']]);
bandeja(4, [[2, 8, 's14', '41'], [2, 9, 's15', '43'], [2, 10, 's16', '45'], [2, 8, 's16', '47']]);
bandeja(5, [[2, 5, 's17', '61'], [2, 5, 's18', '63'], [2, 5, 's19', '65'], [2, 5, 's20', '67']]);
const cliMaq: any[] = [
  { id: 'cm1', cliente_id: 'c1', modelo_id: 'm1', patrimonio: 'P-055', numero_serie: null, contrato: 'comodato', valor_mensal: null, data_instalacao: '2026-10-01', observacoes: null, ativo: true, created_at: iso(9000) },
  { id: 'cm2', cliente_id: 'c2', modelo_id: 'm2', patrimonio: 'P-102', numero_serie: null, contrato: 'comodato', valor_mensal: null, data_instalacao: '2026-11-02', observacoes: null, ativo: true, created_at: iso(9000) },
  { id: 'cm3', cliente_id: 'c3', modelo_id: 'm1', patrimonio: 'P-071', numero_serie: null, contrato: 'locacao', valor_mensal: 350, data_instalacao: '2026-09-15', observacoes: null, ativo: true, created_at: iso(9000) },
];
const cliMaqSlots: any[] = [{ cliente_maquina_id: 'cm2', slot_id: 'sl31', insumo_id: null, defeito: true }];
const estColab: any[] = [
  { colaborador_id: 'u-ana', insumo_id: 'i1', quantidade: 3, atualizado_em: iso(120) },
  { colaborador_id: 'u-ana', insumo_id: 'i4', quantidade: 200, atualizado_em: iso(120) },
  { colaborador_id: 'u-bruno', insumo_id: 'i5', quantidade: 300, atualizado_em: iso(600) },
];
// Estoque estimado nos clientes (o que a visão do banco calcula)
const est = (cliente_id: string, insumo_id: string, capacidade: number, estimado: number, consumo: number, origem: string) => ({
  cliente_id, insumo_id, capacidade, estoque_base: estimado, estoque_em: iso(60), quantidade_padrao: 0, doses_dia: origem === 'doses' ? Math.round(consumo / (ins(insumo_id).consumo_dose || 1)) : null,
  consumo_informado: origem === 'informado' ? consumo : null, consumo_historico: origem === 'historico' ? consumo : null, ultimo_envio: iso(2000),
  consumo_dia: consumo, consumo_origem: origem, estoque_estimado: estimado, percentual: Math.round((estimado / capacidade) * 10000) / 10000,
  dias_restantes: Math.round((estimado / consumo) * 10) / 10, sugestao_envio: Math.max(0, capacidade - estimado), alerta: estimado <= capacidade * 0.1, atencao: estimado <= capacidade * 0.2,
});
const noCliente = [
  est('c1', 'i1', 2, 0.15, 0.35, 'doses'), est('c1', 'i2', 1, 0.18, 0.06, 'historico'), est('c1', 'i3', 1.5, 0.9, 0.1, 'doses'),
  est('c1', 'i4', 300, 210, 40, 'informado'), est('c1', 'i5', 400, 260, 35, 'historico'),
  est('c2', 's0', 14, 1, 1.5, 'historico'), est('c2', 's1', 14, 9, 1.2, 'historico'), est('c2', 's8', 11, 2, 1, 'historico'), est('c2', 's17', 10, 6, 1.4, 'historico'),
  est('c3', 'i1', 2, 1.4, 0.3, 'doses'),
];
const maqDoCliente = (id: string, soComodato: boolean) => cliMaq.filter((m) => m.cliente_id === id && (!soComodato || m.contrato === 'comodato')).map((m) => ({
  ...m, maquina_modelos: { ...modelos.find((x) => x.id === m.modelo_id), maquina_slots: slots.filter((x) => x.modelo_id === m.modelo_id) },
  cliente_maquina_slots: cliMaqSlots.filter((x) => x.cliente_maquina_id === m.id),
}));
let PERFIL_ATUAL = 'admin';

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
    case 'listas': return listas.map((l) => ({ ...l, clientes: l.cliente_id ? { ...cli(l.cliente_id), cliente_maquinas: maqDoCliente(l.cliente_id, PERFIL_ATUAL === 'colaborador') } : null, profiles: l.repositor_id ? { nome: pessoa(l.repositor_id).nome } : null, lista_itens: itens.filter((i) => i.lista_id === l.id) }));
    case 'visitas': return visitas.map((v) => ({ ...v, clientes: { nome: cli(v.cliente_id).nome }, profiles: { nome: pessoa(v.repositor_id).nome }, listas: v.lista_id ? { titulo: listas.find((l) => l.id === v.lista_id)?.titulo } : null }));
    case 'chamados': return chamados.map((c) => ({ ...c, clientes: cli(c.cliente_id), profiles: c.repositor_id ? { nome: pessoa(c.repositor_id).nome } : null, chamado_itens: chamItens.filter((i) => i.chamado_id === c.id).map((i) => ({ ...i, insumos: ins(i.insumo_id) })) }));
    case 'chamado_itens': return chamItens;
    case 'maquina_modelos': return modelos.map((m) => ({ ...m, maquina_slots: slots.filter((x) => x.modelo_id === m.id), cliente_maquinas: cliMaq.filter((x) => x.modelo_id === m.id) }));
    case 'maquina_slots': return slots;
    case 'cliente_maquinas': return cliMaq.filter((m) => PERFIL_ATUAL !== 'colaborador' || m.contrato === 'comodato').map((m) => ({ ...m, clientes: cli(m.cliente_id), maquina_modelos: modelos.find((x) => x.id === m.modelo_id) }));
    case 'cliente_maquina_slots': return cliMaqSlots;
    case 'estoque_colaborador': return estColab.map((e) => ({ ...e, insumos: ins(e.insumo_id) }));
    case 'v_cliente_estoque': return noCliente;
  }
  return [];
}
const fonte: Record<string, any[]> = { listas, lista_itens: itens, visitas, chamados, insumos, clientes, maquina_modelos: modelos, maquina_slots: slots, cliente_maquinas: cliMaq, cliente_maquina_slots: cliMaqSlots, cliente_insumos: padrao, estoque_colaborador: estColab };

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
  PERFIL_ATUAL = perfil;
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
      if (m[2] === 'registrar_contagem') { const e = noCliente.find((x) => x.cliente_id === corpo.p_cliente_id && x.insumo_id === corpo.p_insumo_id); if (e) Object.assign(e, { estoque_estimado: corpo.p_quantidade, percentual: e.capacidade ? corpo.p_quantidade / e.capacidade : null }); return resp({}); }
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
      const chave = (r: any) => r.id && !String(r.id).startsWith(nome[0] + '1') ? 'id:' + r.id : nome === 'cliente_maquina_slots' ? r.cliente_maquina_id + r.slot_id : nome === 'cliente_insumos' ? r.cliente_id + r.insumo_id : null;
      if ((headers.get('Prefer') || '').includes('merge-duplicates') && fonte[nome]) {
        (Array.isArray(corpo) ? corpo : [corpo]).forEach((r: any) => {
          const k = nome === 'cliente_maquina_slots' ? r.cliente_maquina_id + r.slot_id : nome === 'cliente_insumos' ? r.cliente_id + r.insumo_id : r.id;
          const ex = fonte[nome].find((x: any) => (nome === 'cliente_maquina_slots' ? x.cliente_maquina_id + x.slot_id : nome === 'cliente_insumos' ? x.cliente_id + x.insumo_id : x.id) === k);
          if (ex) Object.assign(ex, r); else fonte[nome].push({ id: nome[0] + Date.now(), ...r });
        });
        void chave;
        return resp([]);
      }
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
  const h = location.hash.replace('#', '').split(':')[0];
  return h === 'colaborador' || h === 'cliente' ? h : 'admin';
};
