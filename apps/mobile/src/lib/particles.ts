import type { ParticleItem } from '@/api/types';
import { normalizeAnswer } from './text';

export const BLANK = '＿';

/** Leituras alternativas aceitas ao digitar: a partícula vale pelo hiragana, pelo romaji de som ou pelo de grafia. */
const ALTERNATIVES: Record<string, string[]> = {
  は: ['ha'],
  へ: ['he'],
  を: ['wo'],
};

export function blankSentence(sentence: string, answer: string): string {
  const at = sentence.indexOf(answer);
  return at < 0 ? sentence : `${sentence.slice(0, at)}${BLANK}${sentence.slice(at + answer.length)}`;
}

export function isParticleAnswer(input: string, text: string, romanization: string | null): boolean {
  const given = normalizeAnswer(input).replace(/\s/g, '');
  if (!given) return false;
  const accepted = [text, romanization ?? '', ...(ALTERNATIVES[text] ?? [])].map((value) => normalizeAnswer(value).replace(/\s/g, ''));
  return accepted.includes(given);
}

export interface CycleStep {
  termId: string;
  text: string;
  romanization: string | null;
  role: string;
  explanation: string;
  sentence: string;
  blanked: string;
  reading: string | null;
  translation: string | null;
}

/**
 * Um ciclo de prática: todas as partículas liberadas, sempre da primeira à última, na ordem do curso.
 * `round` só muda qual frase de exemplo aparece em cada partícula.
 */
export function buildCycle(items: ParticleItem[], round: number): CycleStep[] {
  return items.flatMap((item, index) => {
    if (item.examples.length === 0) return [];
    const example = item.examples[(round + index) % item.examples.length];
    return [
      {
        termId: item.termId,
        text: item.text,
        romanization: item.romanization,
        role: item.role,
        explanation: item.explanation,
        sentence: example.sentence,
        blanked: blankSentence(example.sentence, item.text),
        reading: example.reading,
        translation: example.translation,
      },
    ];
  });
}
