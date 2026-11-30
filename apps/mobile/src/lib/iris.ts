import { create } from 'zustand';

/** Fase da transição em vinheta: a tela de carregamento fecha, depois a tela seguinte abre. */
export type IrisPhase = 'idle' | 'close' | 'open';

/** Abaixo disso a tela de carregamento nem chegou a ser notada; não vale animar. */
export const IRIS_MIN_SHOWN_MS = 400;

interface IrisState {
  phase: IrisPhase;
  begin: () => void;
  toOpen: () => void;
  finish: () => void;
}

export const useIris = create<IrisState>((set, get) => ({
  phase: 'idle',
  begin: () => {
    if (get().phase === 'idle') set({ phase: 'close' });
  },
  toOpen: () => {
    if (get().phase === 'close') set({ phase: 'open' });
  },
  finish: () => set({ phase: 'idle' }),
}));

/** Tempo em que uma tela de carregamento recém-fechada ainda conta como "acabou de aparecer". */
export const RECENT_MS = 3000;

let active = 0;
let shownAt = 0;
let leftAt = -Infinity;

/**
 * Registra uma tela de carregamento visível. Ao sair a última delas, dispara a vinheta.
 * Se outra tela de carregamento surgir durante a vinheta, ela fica por baixo, coberta.
 */
export function trackLoadingScreen(now: () => number = Date.now): () => void {
  if (active === 0) shownAt = now();
  active += 1;
  return () => {
    active -= 1;
    if (active > 0) return;
    leftAt = now();
    if (now() - shownAt >= IRIS_MIN_SHOWN_MS) useIris.getState().begin();
  };
}

/** Uma tela de carregamento está aberta ou acabou de fechar: quem vem em seguida não precisa segurar de novo. */
export function loadingWasRecent(now: () => number = Date.now): boolean {
  return active > 0 || now() - leftAt < RECENT_MS;
}

/** Só para testes. */
export function resetIris(): void {
  active = 0;
  shownAt = 0;
  leftAt = -Infinity;
  useIris.setState({ phase: 'idle' });
}
