import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Profile } from './types';

interface AuthCtx { semConexao: boolean; recuperacao: boolean; fimRecuperacao: () => void; session: Session | null; profile: Profile | null; loading: boolean; refresh: () => Promise<void>; sair: () => Promise<void> }
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);

const CHAVE_PERFIL = 'qc-perfil';

function perfilGuardado(id: string): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE_PERFIL) || 'null') as Profile | null;
    return p && p.id === id ? p : null;
  } catch { return null; }
}
function guardaPerfil(p: Profile | null) {
  try {
    if (p) localStorage.setItem(CHAVE_PERFIL, JSON.stringify(p));
    else localStorage.removeItem(CHAVE_PERFIL);
  } catch { /* sem armazenamento */ }
}

/** Rejeita se a promessa demorar mais que `ms`. */
function comLimite<T>(p: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise((ok, erro) => {
    const t = setTimeout(() => erro(new Error('tempo esgotado')), ms);
    Promise.resolve(p).then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); erro(e); });
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recuperacao, setRecuperacao] = useState(false);
  const [semConexao, setSemConexao] = useState(false);
  const usuarioAtual = useRef<string | null>(null);

  const carregaPerfil = useCallback(async (s: Session | null) => {
    if (!s) { setSemConexao(false); setProfile(null); guardaPerfil(null); return; }
    // Mostra na hora o perfil guardado no aparelho; atualiza em segundo plano.
    const guardado = perfilGuardado(s.user.id);
    if (guardado) { setProfile(guardado); setLoading(false); }
    try {
      const { data, error } = await comLimite(
        supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle(), 10000);
      if (error) throw error;
      setSemConexao(false);
      setProfile((data as Profile) ?? null);
      guardaPerfil((data as Profile) ?? null);
    } catch {
      if (!guardado) { setProfile(null); setSemConexao(true); }
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    // Garantia: a tela de carregamento nunca fica presa.
    const trava = setTimeout(() => { if (vivo) setLoading(false); }, 12000);

    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (!vivo) return;
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecuperacao(true);
      const novoId = s?.user.id ?? null;
      // Só recarrega o perfil quando muda o usuário (login, logout, abertura do app).
      // Renovação de token e volta ao app não travam mais a tela.
      if (event === 'INITIAL_SESSION' || novoId !== usuarioAtual.current || event === 'USER_UPDATED') {
        const primeiraVez = event === 'INITIAL_SESSION' || novoId !== usuarioAtual.current;
        usuarioAtual.current = novoId;
        const temGuardado = novoId ? !!perfilGuardado(novoId) : true;
        if (primeiraVez && !temGuardado) setLoading(true);
        // fora do callback para não travar o cliente do Supabase
        setTimeout(() => {
          carregaPerfil(s).finally(() => { if (vivo) { setLoading(false); clearTimeout(trava); } });
        }, 0);
      }
    });
    return () => { vivo = false; clearTimeout(trava); sub.subscription.unsubscribe(); };
  }, [carregaPerfil]);

  return (
    <Ctx.Provider value={{
      session, profile, loading, recuperacao, semConexao, fimRecuperacao: () => setRecuperacao(false),
      refresh: () => carregaPerfil(session),
      sair: async () => { guardaPerfil(null); await supabase.auth.signOut(); },
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
