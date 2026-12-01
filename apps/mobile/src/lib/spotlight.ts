import { create } from 'zustand';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Posição, na janela, de elementos que um tutorial precisa destacar a partir de outra tela (a aba do jogo, por exemplo). */
export const useTargets = create<{ rects: Record<string, Rect>; set: (id: string, rect: Rect) => void }>((set) => ({
  rects: {},
  set: (id, rect) =>
    set((state) => {
      const old = state.rects[id];
      if (old && old.x === rect.x && old.y === rect.y && old.width === rect.width && old.height === rect.height) return state;
      return { rects: { ...state.rects, [id]: rect } };
    }),
}));

/** Mede um elemento na janela; devolve nulo quando ainda não tem tamanho. */
export function measureInWindow(node: { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null): Promise<Rect | null> {
  return new Promise((resolve) => {
    if (!node) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
  });
}
