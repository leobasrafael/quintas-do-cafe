export type Papel = 'admin' | 'repositor' | 'cliente';
export type Unidade = 'kg' | 'g' | 'l' | 'ml' | 'un';
export type StatusLista = 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';
export type StatusItem = 'pendente' | 'ok' | 'nao_encontrado';
export type StatusChamado = 'aberto' | 'em_atendimento' | 'resolvido' | 'cancelado';

export interface Profile {
  id: string; nome: string; email: string | null; telefone: string | null;
  papel: Papel | null; cliente_id: string | null; ativo: boolean; created_at: string;
}
export interface Insumo {
  id: string; nome: string; unidade: Unidade; categoria: string | null;
  estoque_atual: number; estoque_minimo: number; observacoes: string | null; ativo: boolean;
}
export interface Cliente {
  id: string; nome: string; documento: string | null; contato: string | null; telefone: string | null;
  email: string | null; endereco: string | null; latitude: number | null; longitude: number | null;
  raio_checkin_m: number; observacoes: string | null; ativo: boolean;
}
export interface ClienteInsumo { cliente_id: string; insumo_id: string; quantidade_padrao: number }
export interface Lista {
  id: string; titulo: string; tipo: 'reposicao' | 'compra'; cliente_id: string | null; repositor_id: string | null;
  status: StatusLista; data_prevista: string | null; observacoes: string | null; chamado_id: string | null;
  created_at: string; iniciada_em: string | null; concluida_em: string | null;
}
export interface ListaItem {
  id: string; lista_id: string; insumo_id: string; quantidade: number; quantidade_atendida: number | null;
  status: StatusItem; observacao: string | null; atualizado_em: string;
}
export interface Movimentacao {
  id: string; insumo_id: string; tipo: 'entrada' | 'saida' | 'ajuste'; quantidade: number;
  cliente_id: string | null; lista_item_id: string | null; observacao: string | null; usuario_id: string | null; created_at: string;
}
export interface Visita {
  id: string; repositor_id: string; cliente_id: string; lista_id: string | null;
  checkin_em: string; checkin_lat: number | null; checkin_lng: number | null; checkin_distancia_m: number | null;
  checkin_no_local: boolean | null; checkout_em: string | null; checkout_lat: number | null; checkout_lng: number | null;
  checkout_distancia_m: number | null; observacoes: string | null;
}
export interface Chamado {
  id: string; cliente_id: string; aberto_por: string | null; descricao: string | null; status: StatusChamado;
  repositor_id: string | null; resposta: string | null; created_at: string; resolvido_em: string | null;
}
export interface ChamadoItem { id: string; chamado_id: string; insumo_id: string | null; descricao: string | null; quantidade: number | null }
