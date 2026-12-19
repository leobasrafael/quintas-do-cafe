/**
 * O app usa a mesma experiência (a do celular) em qualquer tela:
 * menu no avatar, barra flutuante embaixo e painéis que sobem de baixo.
 * Mantido como hook para os componentes que ainda perguntam.
 */
export function useIsMobile() {
  return true;
}
