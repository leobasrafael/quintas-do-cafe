import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Header, Toaster } from '@simple-ds/react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { dataHora } from '../lib/format';
import { LogoMark } from './Logo';

const NAV = {
  admin: [
    { label: 'Painel', href: '/' },
    { label: 'Estoque', href: '/insumos' },
    { label: 'Clientes', href: '/clientes' },
    { label: 'Listas', href: '/listas' },
    { label: 'Chamados', href: '/chamados' },
    { label: 'Visitas', href: '/visitas' },
    { label: 'Usuários', href: '/usuarios' },
  ],
  repositor: [
    { label: 'Minhas listas', href: '/' },
    { label: 'Check-in', href: '/checkin' },
    { label: 'Chamados', href: '/meus-chamados' },
    { label: 'Minhas visitas', href: '/minhas-visitas' },
  ],
  cliente: [
    { label: 'Chamados', href: '/' },
    { label: 'Visitas', href: '/visitas-recebidas' },
  ],
};

interface Notif { id: string; title: string; description?: string; time: string; read?: boolean }

function useNotificacoesAdmin(ativo: boolean) {
  const [itens, setItens] = useState<Notif[]>([]);
  const [lidas, setLidas] = useState<string[]>(() => JSON.parse(localStorage.getItem('notif-lidas') || '[]'));

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    async function carrega() {
      const semana = new Date(Date.now() - 7 * 864e5).toISOString();
      const [ch, falt] = await Promise.all([
        supabase.from('chamados').select('id, created_at, descricao, clientes(nome)').eq('status', 'aberto').order('created_at', { ascending: false }).limit(20),
        supabase.from('lista_itens').select('id, atualizado_em, observacao, insumos(nome), listas(titulo)').eq('status', 'nao_encontrado').gte('atualizado_em', semana).order('atualizado_em', { ascending: false }).limit(20),
      ]);
      if (!vivo) return;
      const n: Notif[] = [];
      (ch.data || []).forEach((c: any) => n.push({ id: 'c' + c.id, title: `Chamado de emergência: ${c.clientes?.nome ?? ''}`, description: c.descricao || undefined, time: dataHora(c.created_at) }));
      (falt.data || []).forEach((i: any) => n.push({ id: 'f' + i.id, title: `Não encontrado: ${i.insumos?.nome ?? ''}`, description: `${i.listas?.titulo ?? ''}${i.observacao ? ' — ' + i.observacao : ''}`, time: dataHora(i.atualizado_em) }));
      setItens(n);
    }
    carrega();
    const canal = supabase.channel('admin-notif')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chamados' }, carrega)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lista_itens' }, carrega)
      .subscribe();
    return () => { vivo = false; supabase.removeChannel(canal); };
  }, [ativo]);

  return {
    notifications: itens.map((i) => ({ ...i, read: lidas.includes(i.id) })),
    limpar: () => {
      const ids = itens.map((i) => i.id);
      localStorage.setItem('notif-lidas', JSON.stringify(ids));
      setLidas(ids);
    },
  };
}

export function Layout({ children }: { children: ReactNode }) {
  const { profile, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const papel = profile?.papel ?? 'cliente';
  const nav = NAV[papel];
  const { notifications, limpar } = useNotificacoesAdmin(papel === 'admin');

  // Navegação sem recarregar a página nos links do Header
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a');
      if (!a || e.metaKey || e.ctrlKey || a.target === '_blank') return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      navigate(url.pathname + url.search);
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [navigate]);

  const ativo = [...nav].sort((a, b) => b.href.length - a.href.length)
    .find((n) => (n.href === '/' ? pathname === '/' : pathname.startsWith(n.href)))?.label;

  return (
    <>
      <div ref={ref}>
        <Header
          logo={<LogoMark />}
          logoHref="/"
          logoLabel="Quintas do Café"
          navItems={nav}
          activeNav={ativo}
          showNavButton
          showFAQs={false}
          showNotifications={papel === 'admin'}
          notifications={notifications}
          onClearNotifications={limpar}
          user={{ name: profile?.nome || profile?.email || '', company: papel === 'admin' ? 'Administrador' : papel === 'repositor' ? 'Colaborador' : 'Cliente' }}
          onLogout={sair}
          logoutLabel="Sair"
          bordered
        />
      </div>
      <main className="app-main">{children}</main>
      <Toaster />
    </>
  );
}
