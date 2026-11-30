import { BASE_XP, PERFECT_BONUS, REPEAT_FACTOR } from '../progress/xp.rules';

/** XP de uma história: base + 2 por resposta certa de primeira, bônus se acertar tudo. */
export function storyXp(correct: number, total: number, previousRuns: number): number {
  const perfect = total > 0 && correct >= total;
  const full = BASE_XP + correct * 2 + (perfect ? PERFECT_BONUS : 0);
  return previousRuns > 0 ? Math.max(1, Math.ceil(full * REPEAT_FACTOR)) : full;
}

export function storyScore(correct: number, total: number): number {
  return total > 0 ? Math.min(1, Math.max(0, correct / total)) : 1;
}
