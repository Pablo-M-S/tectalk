import type { ExerciseResult } from '@/api/types';

/** Atividades feitas no aparelho que o servidor ainda precisa receber. */
export type OpBody =
  | { kind: 'level'; levelId: string; results: ExerciseResult[] }
  | { kind: 'review'; slug: string; results: ExerciseResult[] }
  | { kind: 'story'; storyId: string; correct: number }
  | { kind: 'notebook_touch'; slug: string; termId: string; answer: string }
  | { kind: 'notebook_master'; slug: string; termId: string }
  | { kind: 'mark'; slug: string; termId: string; memorized: boolean }
  | { kind: 'particle_memorize'; termId: string }
  | { kind: 'particle_practice'; correct: number; total: number };

export type QueuedOp = OpBody & {
  /** Identificador único: o servidor só aplica cada um uma vez. */
  id: string;
  /** Hora em que o aluno fez, em ISO. */
  at: string;
};
