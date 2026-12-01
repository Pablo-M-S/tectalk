import { useWindowDimensions } from 'react-native';

/** Tamanho da área do app. No navegador o app ocupa a janela inteira; offsetX existe para pop-ups caso a área volte a ser limitada. */
export function useViewport() {
  const win = useWindowDimensions();
  return { width: win.width, height: win.height, offsetX: 0 };
}

/** Menu lateral desativado: a barra de abas fica embaixo em qualquer largura. */
export function useWide(): boolean {
  return false;
}
