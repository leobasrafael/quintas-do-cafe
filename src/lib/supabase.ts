import { createClient } from '@supabase/supabase-js';
import { criaDemo, perfilDemo } from '../demo';

// Chave publicável (pública por design); a segurança fica nas políticas RLS do banco.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://tqewmcenhvozwiperktw.supabase.co';
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_4q1UnwYgY8RnHuezOzPejQ_YY8CNcr4';

export const DEMO = import.meta.env.MODE === 'demo';

export const supabase = DEMO
  ? (() => {
    const d = criaDemo(perfilDemo());
    return createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: false, storage: d.storage, storageKey: 'sb-demo-auth-token' },
      global: { fetch: d.fetch },
      realtime: { params: { eventsPerSecond: 0 } },
    });
  })()
  : createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

/** Lança o erro do Supabase com mensagem legível. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(traduzErro(res.error.message));
  return res.data;
}

export function traduzErro(msg: string): string {
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos';
  if (/User is banned/i.test(msg)) return 'Este acesso está desativado';
  if (/already been registered|already registered/i.test(msg)) return 'Já existe um usuário com este e-mail';
  if (/violates foreign key/i.test(msg)) return 'Este registro está em uso e não pode ser excluído';
  if (/duplicate key/i.test(msg)) return 'Registro duplicado';
  return msg;
}

/** Chama a função de gestão de usuários (somente admin). */
export async function adminUsuarios(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-usuarios', { body });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) msg = (await ctx.json()).error || msg;
    } catch { /* mantém a mensagem original */ }
    throw new Error(traduzErro(msg));
  }
  return data;
}
