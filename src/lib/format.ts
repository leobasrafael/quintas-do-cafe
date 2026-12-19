import type { StatusChamado, StatusItem, StatusLista, Unidade } from './types';

export const UNIDADES: { value: Unidade; label: string }[] = [
  { value: 'kg', label: 'Quilo (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'l', label: 'Litro (l)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'un', label: 'Unidade (un)' },
];

export const qtd = (n: number | null | undefined, unidade?: string) =>
  n == null ? '—' : `${Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 3 })}${unidade ? ' ' + unidade : ''}`;

export const dataHora = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

/** "hoje às 14:05", "ontem às 09:10" ou "12/12 às 08:00": mais fácil de ler que a data completa. */
export const quando = (s: string | null | undefined) => {
  if (!s) return '—';
  const d = new Date(s), hoje = new Date();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((dia(hoje) - dia(d)) / 864e5);
  if (diff === 0) return `hoje às ${hora}`;
  if (diff === 1) return `ontem às ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === hoje.getFullYear() ? undefined : '2-digit' })} às ${hora}`;
};

export const data = (s: string | null | undefined) =>
  s ? new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('pt-BR') : '—';

export const duracao = (ini: string, fim: string | null) => {
  const ms = (fim ? new Date(fim) : new Date()).getTime() - new Date(ini).getTime();
  const min = Math.max(0, Math.round(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
};

/** Converte texto digitado (aceita vírgula) em número. */
export const num = (s: string) => {
  const n = Number(String(s).replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};
export const numStr = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

type BadgeVar = 'neutral' | 'success' | 'alert' | 'error' | 'scheme-color';
export const STATUS_LISTA: Record<StatusLista, { label: string; variant: BadgeVar }> = {
  pendente: { label: 'Pendente', variant: 'neutral' },
  em_andamento: { label: 'Em andamento', variant: 'scheme-color' },
  concluida: { label: 'Concluída', variant: 'success' },
  cancelada: { label: 'Cancelada', variant: 'error' },
};
export const STATUS_ITEM: Record<StatusItem, { label: string; variant: BadgeVar }> = {
  pendente: { label: 'Pendente', variant: 'neutral' },
  ok: { label: 'OK', variant: 'success' },
  nao_encontrado: { label: 'Não encontrado', variant: 'error' },
};
export const STATUS_CHAMADO: Record<StatusChamado, { label: string; variant: BadgeVar }> = {
  aberto: { label: 'Aberto', variant: 'error' },
  em_atendimento: { label: 'Em atendimento', variant: 'alert' },
  resolvido: { label: 'Resolvido', variant: 'success' },
  cancelado: { label: 'Cancelado', variant: 'neutral' },
};
// Tipos de usuário disponíveis no cadastro. ('repositor' é o nome interno do Colaborador.)
export const PAPEIS = [
  { value: 'admin', label: 'Administrador' },
  { value: 'repositor', label: 'Colaborador' },
  { value: 'cliente', label: 'Cliente' },
];
export const nomePapel = (p: string | null) => (p === 'admin' ? 'Administrador' : p === 'repositor' ? 'Colaborador' : p === 'cliente' ? 'Cliente' : 'Sem papel');

export const CONTRATOS = [
  { value: 'comodato', label: 'Comodato' },
  { value: 'locacao', label: 'Locação' },
];
export const TIPOS_MAQUINA = [
  { value: 'cafe', label: 'Café (canisters)' },
  { value: 'snacks', label: 'Snacks (molas)' },
];
export const pct = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(Number(n) * 100)}%`);
/** dd/mm/aaaa -> aaaa-mm-dd (ou null) */
export const dataISO = (s: string) => {
  const m = s.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
export const dataBR = (s: string | null | undefined) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '');
