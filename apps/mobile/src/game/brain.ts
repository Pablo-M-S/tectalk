/** Mapa da mente: o cérebro começa pequeno e cresce quando todas as fases dele são concluídas. */
export interface BrainNode {
  id: number;
  title: string;
  /** Posição da ficha sobre o desenho do cérebro, de 0 a 1. */
  x: number;
  y: number;
}

export interface BrainStage {
  /** Tamanho do cérebro em relação ao espaço do mapa. */
  scale: number;
  nodes: BrainNode[];
}

export const BRAIN_STAGES: BrainStage[] = [
  {
    scale: 0.62,
    nodes: [
      { id: 0, title: 'Dia 1', x: 0.24, y: 0.5 },
      { id: 1, title: 'Dia 2', x: 0.5, y: 0.26 },
      { id: 2, title: 'Dia 3', x: 0.76, y: 0.45 },
    ],
  },
];

export type NodeState = 'done' | 'current' | 'locked';

/** Concluída, a próxima a jogar (marcada com a bandeirinha) ou ainda trancada. */
export function nodeState(index: number, completed: readonly number[]): NodeState {
  if (completed.includes(index)) return 'done';
  const previousDone = index === 0 || completed.includes(index - 1);
  return previousDone ? 'current' : 'locked';
}
