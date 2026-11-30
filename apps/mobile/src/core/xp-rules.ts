import type { ExerciseResult } from '@/api/types';

/**
 * Mesmas regras de XP do servidor. O aparelho usa para mostrar o resultado na hora,
 * quando a atividade foi feita sem rede; ao sincronizar, vale o número do servidor.
 */
export const BASE_XP = 10;
export const PERFECT_BONUS = 5;
export const REPEAT_FACTOR = 0.25;
export const XP_PER_CORRECT_REVIEW = 2;

/** Um resultado por termo: só conta como acerto quem acertou em todas as tentativas. */
export function uniqueResults(results: ExerciseResult[]): ExerciseResult[] {
  const byTerm = new Map<string, boolean>();
  for (const { termId, correct } of results) {
    byTerm.set(termId, (byTerm.get(termId) ?? true) && correct);
  }
  return [...byTerm].map(([termId, correct]) => ({ termId, correct }));
}

export function lessonXp(correct: number, score: number, previousCompletions: number): number {
  const full = BASE_XP + correct + (score === 1 ? PERFECT_BONUS : 0);
  return previousCompletions > 0 ? Math.max(1, Math.ceil(full * REPEAT_FACTOR)) : full;
}

export function storyXp(correct: number, total: number, previousRuns: number): number {
  const perfect = total > 0 && correct >= total;
  const full = BASE_XP + correct * 2 + (perfect ? PERFECT_BONUS : 0);
  return previousRuns > 0 ? Math.max(1, Math.ceil(full * REPEAT_FACTOR)) : full;
}

export function storyScore(correct: number, total: number): number {
  return total > 0 ? Math.min(1, Math.max(0, correct / total)) : 1;
}
