import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import '@simple-ds/react/dist/index.css';
import { configureSds } from '@simple-ds/react';
import { registerSW } from 'virtual:pwa-register';
import { AuthProvider } from './lib/auth';
import App from './App';
import './styles.css';

configureSds({ theme: 'light', colorScheme: 'wood', radius: 'medium', font: 'source-sans' });
const DEMO = import.meta.env.MODE === 'demo';
if (!DEMO) {
  // Procura versão nova ao abrir, a cada minuto e sempre que o app volta para a frente
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const checar = () => { if (navigator.onLine) reg.update().catch(() => undefined); };
      setInterval(checar, 60_000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checar(); });
    },
  });
}
// Na demonstração, '#admin:/estoque' abre direto numa tela
const rotaDemo = location.hash.split(':')[1] || '/';
const Router = DEMO ? (p: { children: React.ReactNode }) => <MemoryRouter initialEntries={[rotaDemo]}>{p.children}</MemoryRouter> : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Router>
  </React.StrictMode>,
);
