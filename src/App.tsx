import { Navigate, Route, Routes } from 'react-router-dom';
import { Button, Spinner, Text } from '@simple-ds/react';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/admin/Dashboard';
import Insumos from './pages/admin/Insumos';
import Usuarios from './pages/admin/Usuarios';
import Listas from './pages/admin/Listas';
import ListaAdmin from './pages/admin/ListaAdmin';
import ChamadosAdmin from './pages/admin/Chamados';
import VisitasAdmin from './pages/admin/Visitas';
import Estoque from './pages/admin/Estoque';
import Maquinas, { MaquinaModeloPage } from './pages/admin/Maquinas';
import MaquinaInstalada from './pages/admin/MaquinaInstalada';
import MeuEstoque from './pages/repositor/MeuEstoque';
import ClientePage from './pages/admin/ClientePage';
import MinhasListas from './pages/repositor/MinhasListas';
import ListaChecklist from './pages/repositor/ListaChecklist';
import CheckinAvulso from './pages/repositor/CheckinAvulso';
import MeusChamados from './pages/repositor/MeusChamados';
import MinhasVisitas from './pages/repositor/MinhasVisitas';
import ChamadosCliente from './pages/cliente/ChamadosCliente';
import VisitasCliente from './pages/cliente/VisitasCliente';
import { Logo } from './components/Logo';
import NovaSenha from './pages/NovaSenha';

export default function App() {
  const { session, profile, loading, sair, recuperacao, semConexao, refresh } = useAuth();

  if (loading) return <div className="center-screen"><Spinner size="lg" /></div>;
  if (!session) return <Login />;
  if (recuperacao) return <NovaSenha />;
  if (semConexao) {
    return (
      <div className="center-screen">
        <div className="login-box stack">
          <Logo />
          <Text as="h1" variant="titleMd">Sem conexão</Text>
          <Text as="p" variant="bodyMd">Não conseguimos falar com o servidor. Confira a internet e tente de novo.</Text>
          <Button label="Tentar de novo" onClick={() => { refresh(); }} />
          <Button label="Sair" variant="ghost" onClick={sair} />
        </div>
      </div>
    );
  }
  if (!profile?.ativo || !profile.papel) {
    return (
      <div className="center-screen">
        <div className="login-box stack">
          <Logo />
          <Text as="h1" variant="titleMd">Acesso pendente</Text>
          <Text as="p" variant="bodyMd">Seu usuário ainda não foi liberado ou está desativado. Fale com o administrador.</Text>
          <Button label="Sair" variant="ghost" onClick={sair} />
        </div>
      </div>
    );
  }

  return (
    <Layout>
      {profile.papel === 'admin' && (
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/insumos" element={<Insumos />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/maquinas" element={<Maquinas />} />
          <Route path="/maquinas/instalada/:id" element={<MaquinaInstalada />} />
          <Route path="/maquinas/:id" element={<MaquinaModeloPage />} />
          <Route path="/clientes" element={<Navigate to="/usuarios?perfil=cliente" replace />} />
          <Route path="/clientes/:id" element={<ClientePage />} />
          <Route path="/usuarios" element={<Usuarios />} />
          <Route path="/listas" element={<Listas />} />
          <Route path="/listas/:id" element={<ListaAdmin />} />
          <Route path="/chamados" element={<ChamadosAdmin />} />
          <Route path="/visitas" element={<VisitasAdmin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {profile.papel === 'repositor' && (
        <Routes>
          <Route path="/" element={<MinhasListas />} />
          <Route path="/lista/:id" element={<ListaChecklist />} />
          <Route path="/checkin" element={<CheckinAvulso />} />
          <Route path="/meu-estoque" element={<MeuEstoque />} />
          <Route path="/maquinas/instalada/:id" element={<MaquinaInstalada />} />
          <Route path="/meus-chamados" element={<MeusChamados />} />
          <Route path="/minhas-visitas" element={<MinhasVisitas />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
      {profile.papel === 'cliente' && (
        <Routes>
          <Route path="/" element={<ChamadosCliente />} />
          <Route path="/visitas-recebidas" element={<VisitasCliente />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Layout>
  );
}
