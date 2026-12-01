import { Platform, useWindowDimensions } from 'react-native';

/** Largura máxima do app no navegador: em telas grandes ele fica numa coluna central. */
export const APP_MAX_WIDTH = 480;

/** Tamanho da área do app (na web, limitado à coluna) e o recuo lateral de quem fica fora dela (pop-ups). */
export function useViewport() {
  const win = useWindowDimensions();
  const web = Platform.OS === 'web';
  const width = web ? Math.min(win.width, APP_MAX_WIDTH) : win.width;
  return { width, height: win.height, offsetX: web ? Math.max(0, Math.round((win.width - width) / 2)) : 0 };
}
