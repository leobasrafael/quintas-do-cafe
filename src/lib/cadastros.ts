import { check, supabase } from './supabase';
import type { Cliente, ClienteEstoque, ClienteInsumo, EstoqueColaborador, Insumo, Profile } from './types';

/** Cadastros usados nos formulários de listas e chamados (admin). */
export async function carregaCadastros() {
  const [i, c, r, p, ce, ec, cm] = await Promise.all([
    supabase.from('insumos').select('*').order('nome'),
    supabase.from('clientes').select('id, nome, endereco, latitude, longitude, raio_checkin_m, ativo').order('nome'),
    supabase.from('profiles').select('*').eq('papel', 'repositor').eq('ativo', true).order('nome'),
    supabase.from('cliente_insumos').select('*'),
    supabase.from('v_cliente_estoque').select('*'),
    supabase.from('estoque_colaborador').select('*'),
    supabase.from('cliente_maquinas').select('cliente_id, contrato, ativo'),
  ]);
  return {
    insumos: check(i) as Insumo[],
    clientes: check(c) as Cliente[],
    repositores: check(r) as Profile[],
    padrao: check(p) as ClienteInsumo[],
    noCliente: check(ce) as ClienteEstoque[],
    porColaborador: check(ec) as EstoqueColaborador[],
    contratos: check(cm) as { cliente_id: string; contrato: 'locacao' | 'comodato'; ativo: boolean }[],
  };
}
export type Cadastros = Awaited<ReturnType<typeof carregaCadastros>>;
