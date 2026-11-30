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
  begin: () => set({ phase: 'close' }),
  toOpen: () => {
    if (get().phase === 'close') set({ phase: 'open' });
  },
  finish: () => set({ phase: 'idle' }),
}));

let active = 0;
let shownAt = 0;

/**
 * Registra uma tela de carregamento visível. Ao sair a última delas, dispara a vinheta;
 * se outra tela de carregamento surgir em seguida, a transição é cancelada para não piscar.
 */
export function trackLoadingScreen(now: () => number = Date.now): () => void {
  if (active === 0) shownAt = now();
  active += 1;
  if (useIris.getState().phase !== 'idle') useIris.getState().finish();
  return () => {
    active -= 1;
    if (active > 0) return;
    if (now() - shownAt >= IRIS_MIN_SHOWN_MS) useIris.getState().begin();
  };
}

/** Só para testes. */
export function resetIris(): void {
  active = 0;
  shownAt = 0;
  useIris.setState({ phase: 'idle' });
}
