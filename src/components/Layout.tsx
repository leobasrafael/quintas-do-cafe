import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Header, Toaster } from '@simple-ds/react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { debounce } from '../lib/useData';
import { dataHora } from '../lib/format';
import { LogoMark } from './Logo';
import {
  AddRegular, AlertUrgentFilled, AlertUrgentRegular, BoxFilled, BoxRegular, ClipboardTaskListLtrFilled, ClipboardTaskListLtrRegular,
  HistoryFilled, HistoryRegular, HomeFilled, HomeRegular, LocationFilled, LocationRegular, PersonAddRegular,
  GridRegular, GridFilled, PeopleRegular, BeakerRegular, ArchiveRegular, VehicleTruckProfileRegular,
} from '@fluentui/react-icons';

const NAV = {
  admin: [
    { label: 'Painel', href: '/' },
    { label: 'Estoque', href: '/estoque' },
    { label: 'Listas', href: '/listas' },
    { label: 'Chamados', href: '/chamados' },
    { label: 'Clientes e usuários', href: '/usuarios' },
    { label: 'Insumos', href: '/insumos' },
    { label: 'Máquinas', href: '/maquinas' },
    { label: 'Visitas', href: '/visitas' },
  ],
  repositor: [
    { label: 'Minhas listas', href: '/' },
    { label: 'Check-in', href: '/checkin' },
    { label: 'Meu estoque', href: '/meu-estoque' },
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
  const [lidas, setLidas] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('notif-lidas') || '[]'); } catch { return []; } });

  useEffect(() => {
    if (!ativo) return;
    let vivo = true;
    async function carrega() {
      const semana = new Date(Date.now() - 7 * 864e5).toISOString();
      const [ch, falt, acab] = await Promise.all([
        supabase.from('chamados').select('id, created_at, descricao, clientes(nome)').eq('status', 'aberto').order('created_at', { ascending: false }).limit(20),
        supabase.from('lista_itens').select('id, atualizado_em, observacao, insumos(nome), listas(titulo)').eq('status', 'nao_encontrado').gte('atualizado_em', semana).order('atualizado_em', { ascending: false }).limit(20),
        supabase.from('v_cliente_estoque').select('cliente_id, insumo_id, percentual, estoque_em').eq('alerta', true).limit(20),
      ]);
      if (!vivo) return;
      const n: Notif[] = [];
      (ch.data || []).forEach((c: any) => n.push({ id: 'c' + c.id, title: `Chamado de emergência: ${c.clientes?.nome ?? ''}`, description: c.descricao || undefined, time: dataHora(c.created_at) }));
      (falt.data || []).forEach((i: any) => n.push({ id: 'f' + i.id, title: `Não encontrado: ${i.insumos?.nome ?? ''}`, description: `${i.listas?.titulo ?? ''}${i.observacao ? ' — ' + i.observacao : ''}`, time: dataHora(i.atualizado_em) }));
      if ((acab.data || []).length) {
        const ids = [...new Set((acab.data || []).map((a: any) => a.cliente_id))];
        const [cl, ins] = await Promise.all([
          supabase.from('clientes').select('id, nome').in('id', ids),
          supabase.from('insumos').select('id, nome').in('id', (acab.data || []).map((a: any) => a.insumo_id)),
        ]);
        if (!vivo) return;
        (acab.data || []).forEach((a: any) => n.unshift({
          id: `a${a.cliente_id}${a.insumo_id}${a.estoque_em}`,
          title: `Abastecer: ${(cl.data || []).find((c: any) => c.id === a.cliente_id)?.nome ?? ''}`,
          description: `${(ins.data || []).find((i: any) => i.id === a.insumo_id)?.nome ?? ''} em ${Math.round(Number(a.percentual) * 100)}% da capacidade`,
          time: 'agora',
        }));
      }
      setItens(n);
    }
    carrega();
    const r = debounce(carrega);
    const canal = supabase.channel('admin-notif')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chamados' }, r)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lista_itens' }, r)
      .subscribe();
    return () => { vivo = false; r.cancel(); supabase.removeChannel(canal); };
  }, [ativo]);

  return {
    notifications: itens.map((i) => ({ ...i, read: lidas.includes(i.id) })),
    limpar: () => {
      const ids = itens.map((i) => i.id);
      try { localStorage.setItem('notif-lidas', JSON.stringify(ids)); } catch { /* sem armazenamento */ }
      setLidas(ids);
    },
  };
}

/** Força buscar a versão mais nova do app e recarrega. */
async function atualizarApp() {
  try {
    const regs = await navigator.serviceWorker?.getRegistrations?.() ?? [];
    await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
    if ('caches' in window) { const k = await caches.keys(); await Promise.all(k.map((c) => caches.delete(c))); }
  } finally { location.reload(); }
}

export function Layout({ children }: { children: ReactNode }) {
  const { profile, sair } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const papel = profile?.papel ?? 'cliente';
  const nav = NAV[papel];
  const { notifications, limpar } = useNotificacoesAdmin(papel === 'admin');
  const [quick, setQuick] = useState(false);
  const [mais, setMais] = useState(false);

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

  useEffect(() => { setQuick(false); setMais(false); }, [pathname]);

  const ativoHref = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const ativo = [...nav].sort((a, b) => b.href.length - a.href.length).find((n) => ativoHref(n.href))?.label;
  const barra = BARRA[papel];
  const extras = nav.filter((n) => !barra.some((b) => b.href === n.href));
  const acoes = ACOES[papel];
  const secoesMais = MAIS[papel];
  const maisAtivo = secoesMais.some((m) => ativoHref(m.href));

  return (
    <>
      <div ref={ref}>
        <Header
          logo={<LogoMark />}
          logoHref="/"
          logoLabel="Quintas do Café"
          navItems={[]}
          activeNav={ativo}
          showNavButton={false}
          showFAQs={false}
          showNotifications={papel === 'admin'}
          notifications={notifications}
          onClearNotifications={limpar}
          user={{ name: profile?.nome || profile?.email || '', company: papel === 'admin' ? 'Administrador' : papel === 'repositor' ? 'Colaborador' : 'Cliente' }}
          profileMenuItems={[...extras.map((n) => ({ label: n.label, onClick: () => navigate(n.href) })), { label: `Atualizar app (versão ${__VERSAO__})`, onClick: atualizarApp }]}
          onLogout={sair}
          logoutLabel="Sair"
          bordered
        />
      </div>
      <main className="app-main com-barra">{children}</main>

      {(
        <>
          {(quick || mais) && <div className="quick-overlay" onClick={() => { setQuick(false); setMais(false); }} />}
          <div className={`quick-menu mais-menu${mais ? ' open' : ''}`} role="menu" aria-hidden={!mais}>
            <div className="mais-titulo">Outras telas</div>
            {secoesMais.map((a) => (
              <button key={a.href} className={`quick-menu-item${ativoHref(a.href) ? ' ativo' : ''}`} role="menuitem" tabIndex={mais ? 0 : -1} onClick={() => { setMais(false); navigate(a.href); }}>
                <span className="quick-menu-icon">{a.icon}</span>
                <span className="mais-texto"><b>{a.label}</b><small>{a.desc}</small></span>
              </button>
            ))}
          </div>
          <div className={`quick-menu${quick ? ' open' : ''}`} role="menu" aria-hidden={!quick}>
            {acoes.map((a) => (
              <button key={a.label} className="quick-menu-item" role="menuitem" tabIndex={quick ? 0 : -1} onClick={() => { setQuick(false); navigate(a.href); }}>
                <span className="quick-menu-icon">{a.icon}</span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>
          <nav className="bottom-nav" aria-label="Menu principal">
            <div className="bottom-nav-left">
              {barra.slice(0, 1).map((b) => <ItemBarra key={b.href} item={b} ativo={ativoHref(b.href)} onClick={() => navigate(b.href)} />)}
            </div>
            <div className="bottom-nav-middle">
              {barra.slice(1).map((b) => <ItemBarra key={b.href} item={b} ativo={ativoHref(b.href)} onClick={() => navigate(b.href)} />)}
              {secoesMais.length > 0 && (
                <ItemBarra item={{ label: 'Mais', href: '#mais', icon: <GridRegular />, iconAtivo: <GridFilled /> }} ativo={maisAtivo || mais} onClick={() => { setQuick(false); setMais((m) => !m); }} />
              )}
            </div>
            {acoes.length > 0 && (
              <div className="bottom-nav-add-slot">
                <button className={`bottom-nav-add${quick ? ' open' : ''}`} aria-label="Novo" aria-expanded={quick} onClick={() => { setMais(false); setQuick((q) => !q); }}>
                  <AddRegular />
                </button>
              </div>
            )}
          </nav>
        </>
      )}
      <Toaster />
    </>
  );
}

interface ItemNav { label: string; href: string; icon: ReactNode; iconAtivo: ReactNode }

function ItemBarra({ item, ativo, onClick }: { item: ItemNav; ativo: boolean; onClick: () => void }) {
  return (
    <button className={`bottom-nav-item${ativo ? ' active' : ''}`} aria-label={item.label} aria-current={ativo ? 'page' : undefined} onClick={onClick}>
      <span className="bottom-nav-indicator">{ativo ? item.iconAtivo : item.icon}</span>
      <span>{item.label}</span>
    </button>
  );
}

const BARRA: Record<'admin' | 'repositor' | 'cliente', ItemNav[]> = {
  admin: [
    { label: 'Painel', href: '/', icon: <HomeRegular />, iconAtivo: <HomeFilled /> },
    { label: 'Estoque', href: '/estoque', icon: <BoxRegular />, iconAtivo: <BoxFilled /> },
    { label: 'Listas', href: '/listas', icon: <ClipboardTaskListLtrRegular />, iconAtivo: <ClipboardTaskListLtrFilled /> },
    { label: 'Chamados', href: '/chamados', icon: <AlertUrgentRegular />, iconAtivo: <AlertUrgentFilled /> },
  ],
  repositor: [
    { label: 'Listas', href: '/', icon: <ClipboardTaskListLtrRegular />, iconAtivo: <ClipboardTaskListLtrFilled /> },
    { label: 'Check-in', href: '/checkin', icon: <LocationRegular />, iconAtivo: <LocationFilled /> },
    { label: 'Meu estoque', href: '/meu-estoque', icon: <BoxRegular />, iconAtivo: <BoxFilled /> },
    { label: 'Chamados', href: '/meus-chamados', icon: <AlertUrgentRegular />, iconAtivo: <AlertUrgentFilled /> },
    { label: 'Visitas', href: '/minhas-visitas', icon: <HistoryRegular />, iconAtivo: <HistoryFilled /> },
  ],
  cliente: [
    { label: 'Chamados', href: '/', icon: <AlertUrgentRegular />, iconAtivo: <AlertUrgentFilled /> },
    { label: 'Visitas', href: '/visitas-recebidas', icon: <HistoryRegular />, iconAtivo: <HistoryFilled /> },
  ],
};

const ACOES: Record<'admin' | 'repositor' | 'cliente', { label: string; href: string; icon: ReactNode }[]> = {
  admin: [
    { label: 'Nova lista', href: '/listas?novo=1', icon: <ClipboardTaskListLtrRegular /> },
    { label: 'Novo chamado', href: '/chamados?novo=1', icon: <AlertUrgentRegular /> },
    { label: 'Novo insumo', href: '/insumos?novo=1', icon: <BoxRegular /> },
    { label: 'Novo modelo de máquina', href: '/maquinas/novo', icon: <BoxRegular /> },
    { label: 'Novo usuário ou cliente', href: '/usuarios?novo=repositor', icon: <PersonAddRegular /> },
  ],
  // Colaborador e cliente já têm a ação principal na própria tela: sem botão + repetido
  repositor: [],
  cliente: [],
};

/** Telas que não cabem na barra: abrem pelo botão "Mais" (e também pelo menu do avatar). */
const MAIS: Record<'admin' | 'repositor' | 'cliente', { label: string; desc: string; href: string; icon: ReactNode }[]> = {
  admin: [
    { label: 'Clientes e usuários', desc: 'Cadastro, máquinas e estoque de cada cliente', href: '/usuarios', icon: <PeopleRegular /> },
    { label: 'Insumos', desc: 'Produtos, unidade e consumo por dose', href: '/insumos', icon: <BeakerRegular /> },
    { label: 'Máquinas', desc: 'Modelos de café e de molas', href: '/maquinas', icon: <ArchiveRegular /> },
    { label: 'Visitas', desc: 'Check-ins da equipe com localização', href: '/visitas', icon: <VehicleTruckProfileRegular /> },
  ],
  repositor: [],
  cliente: [],
};
