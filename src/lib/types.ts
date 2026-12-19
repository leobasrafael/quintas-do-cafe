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
  embalagem: string | null; conteudo_embalagem: number | null; consumo_dose: number | null;
}
export interface Cliente {
  id: string; nome: string; documento: string | null; contato: string | null; telefone: string | null;
  email: string | null; endereco: string | null; latitude: number | null; longitude: number | null;
  raio_checkin_m: number; observacoes: string | null; ativo: boolean;
}
export interface ClienteInsumo {
  cliente_id: string; insumo_id: string; quantidade_padrao: number; estoque: number; estoque_em: string;
  capacidade: number | null; doses_dia: number | null; consumo_diario: number | null;
}
export interface ClienteEstoque {
  cliente_id: string; insumo_id: string; capacidade: number | null; estoque_base: number; estoque_em: string;
  quantidade_padrao: number | null; doses_dia: number | null; consumo_informado: number | null; consumo_historico: number | null;
  ultimo_envio: string | null; consumo_dia: number | null; consumo_origem: 'informado' | 'doses' | 'historico' | null;
  estoque_estimado: number; percentual: number | null; dias_restantes: number | null; sugestao_envio: number | null;
  alerta: boolean | null; atencao: boolean | null;
}
export interface EstoqueColaborador { colaborador_id: string; insumo_id: string; quantidade: number; atualizado_em: string }
export type TipoMaquina = 'cafe' | 'snacks';
export type Contrato = 'locacao' | 'comodato';
export interface MaquinaModelo { id: string; nome: string; fabricante: string | null; tipo: TipoMaquina; observacoes: string | null; ativo: boolean }
export interface MaquinaSlot {
  id: string; modelo_id: string; posicao: string; insumo_id: string | null; capacidade: number; ordem: number;
  bandeja: number | null; coluna: number | null; largura: number;
}
export interface ClienteMaquinaSlot { cliente_maquina_id: string; slot_id: string; insumo_id: string | null; defeito: boolean }
export interface ClienteMaquina {
  id: string; cliente_id: string; modelo_id: string; patrimonio: string | null; numero_serie: string | null; contrato: Contrato;
  valor_mensal: number | null; data_instalacao: string | null; observacoes: string | null; ativo: boolean;
}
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
  id: string; insumo_id: string; tipo: 'entrada' | 'saida' | 'ajuste' | 'transferencia'; quantidade: number; colaborador_id: string | null;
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
