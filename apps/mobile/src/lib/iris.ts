import { create } from 'zustand';
import type { SoundName } from './sounds';

/** Fase da transição em vinheta: a tela de carregamento fecha, depois a tela seguinte abre. */
export type IrisPhase = 'idle' | 'close' | 'open';

/** Origem da vinheta: entrada no app (sons padrão), início de lição/revisão ou troca de tela (sons relaxantes próprios). */
export type IrisKind = 'load' | 'session' | 'nav';

/** Abaixo disso a tela de carregamento nem chegou a ser notada; não vale animar. */
export const IRIS_MIN_SHOWN_MS = 400;

interface IrisState {
  phase: IrisPhase;
  /** Com fundo: a vinheta fecha sobre a tela de carregamento. Sem fundo: fecha sobre a tela em uso. */
  backdrop: boolean;
  /** Roda quando a tela está toda coberta, para trocar de tela sem ninguém ver. */
  onCovered: (() => void) | null;
  /** Som próprio da transição; sem ele, tocam os sons padrão da vinheta. */
  sound: SoundName | null;
  kind: IrisKind;
  begin: (kind?: IrisKind) => void;
  go: (action: () => void, sound?: SoundName) => void;
  toOpen: () => void;
  finish: () => void;
}

export const useIris = create<IrisState>((set, get) => ({
  phase: 'idle',
  backdrop: true,
  onCovered: null,
  sound: null,
  kind: 'load',
  begin: (kind = 'load') => {
    if (get().phase === 'idle') set({ phase: 'close', backdrop: true, onCovered: null, sound: null, kind });
  },
  go: (action, sound) => {
    if (get().phase === 'idle') set({ phase: 'close', backdrop: false, onCovered: action, sound: sound ?? null, kind: 'nav' });
  },
  toOpen: () => {
    if (get().phase === 'close') set({ phase: 'open' });
  },
  finish: () => set({ phase: 'idle', onCovered: null }),
}));

/** Tempo em que uma tela de carregamento recém-fechada ainda conta como "acabou de aparecer". */
export const RECENT_MS = 3000;

let active = 0;
let shownAt = 0;
let leftAt = -Infinity;
let sessionShown = false;

/**
 * Registra uma tela de carregamento visível. Ao sair a última delas, dispara a vinheta.
 * Se outra tela de carregamento surgir durante a vinheta, ela fica por baixo, coberta.
 */
export function trackLoadingScreen(now: () => number = Date.now, kind: IrisKind = 'load'): () => void {
  if (active === 0) {
    shownAt = now();
    sessionShown = false;
  }
  if (kind === 'session') sessionShown = true;
  active += 1;
  return () => {
    active -= 1;
    if (active > 0) return;
    leftAt = now();
    if (now() - shownAt >= IRIS_MIN_SHOWN_MS) useIris.getState().begin(sessionShown ? 'session' : 'load');
  };
}

/** Uma tela de carregamento está aberta ou acabou de fechar: quem vem em seguida não precisa segurar de novo. */
export function loadingWasRecent(now: () => number = Date.now): boolean {
  return active > 0 || now() - leftAt < RECENT_MS;
}

/** Troca de tela com a vinheta: fecha sobre a tela atual, navega no escuro e abre já na tela nova. */
export function irisGo(action: () => void, sound?: SoundName): void {
  useIris.getState().go(action, sound);
}

/** Só para testes. */
export function resetIris(): void {
  active = 0;
  sessionShown = false;
  shownAt = 0;
  leftAt = -Infinity;
  useIris.setState({ phase: 'idle', backdrop: true, onCovered: null, sound: null, kind: 'load' });
}
