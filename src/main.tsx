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
if (!DEMO) registerSW({ immediate: true });
const Router = DEMO ? MemoryRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <AuthProvider>
        <App />
      </AuthProvider>
    </Router>
  </React.StrictMode>,
);
