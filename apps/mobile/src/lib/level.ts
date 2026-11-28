/**
 * Level por palavras memorizadas. Subir exige um pouco mais a cada vez:
 * Level 1 → 2 pede 10 palavras, depois 15, 20, 25...
 */
export const FIRST_LEVEL_WORDS = 10;
export const LEVEL_WORDS_STEP = 5;

export interface WordLevel {
  level: number;
  /** Palavras já marcadas dentro do level atual. */
  into: number;
  /** Palavras que o level atual exige para completar. */
  needed: number;
  /** 0 a 1, preenchimento da barra. */
  ratio: number;
}

/** Palavras necessárias para sair do level `level` para o seguinte. */
export const wordsToNext = (level: number): number => FIRST_LEVEL_WORDS + LEVEL_WORDS_STEP * (level - 1);

export function wordLevel(memorized: number): WordLevel {
  let remaining = Math.max(0, Math.floor(memorized));
  let level = 1;
  while (remaining >= wordsToNext(level)) {
    remaining -= wordsToNext(level);
    level += 1;
  }
  const needed = wordsToNext(level);
  return { level, into: remaining, needed, ratio: remaining / needed };
}
