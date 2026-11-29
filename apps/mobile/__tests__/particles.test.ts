import type { ParticleItem } from '../src/api/types';
import { BLANK, blankSentence, buildCycle, isParticleAnswer } from '../src/lib/particles';

const item = (order: number, text: string, sentences: string[]): ParticleItem => ({
  termId: `t${order}`,
  order,
  text,
  romanization: null,
  role: 'função',
  explanation: 'explicação',
  usageNote: null,
  collocations: [],
  examples: sentences.map((sentence) => ({ sentence, reading: null, translation: 'tradução' })),
  memorized: false,
});

describe('partículas', () => {
  it('troca a partícula por uma lacuna', () => {
    expect(blankSentence('私は学生です。', 'は')).toBe(`私${BLANK}学生です。`);
    expect(blankSentence('いい天気ですね。', 'ね')).toBe(`いい天気です${BLANK}。`);
    expect(blankSentence('sem a partícula', 'は')).toBe('sem a partícula');
  });

  it('aceita hiragana e romaji, inclusive a grafia alternativa', () => {
    expect(isParticleAnswer('は', 'は', 'wa')).toBe(true);
    expect(isParticleAnswer('wa', 'は', 'wa')).toBe(true);
    expect(isParticleAnswer(' HA ', 'は', 'wa')).toBe(true);
    expect(isParticleAnswer('o', 'を', 'o')).toBe(true);
    expect(isParticleAnswer('wo', 'を', 'o')).toBe(true);
    expect(isParticleAnswer('he', 'へ', 'e')).toBe(true);
    expect(isParticleAnswer('ga', 'が', 'ga')).toBe(true);
  });

  it('recusa resposta errada ou vazia', () => {
    expect(isParticleAnswer('が', 'は', 'wa')).toBe(false);
    expect(isParticleAnswer('ga', 'は', 'wa')).toBe(false);
    expect(isParticleAnswer('', 'は', 'wa')).toBe(false);
    expect(isParticleAnswer('　', 'は', 'wa')).toBe(false);
  });

  it('o ciclo sempre começa pela primeira e segue na ordem, sem pular nenhuma', () => {
    const items = [item(1, 'は', ['私は学生です。', 'これは本です。']), item(2, 'が', ['猫が好きです。']), item(3, 'を', ['水を飲みます。'])];
    for (const round of [0, 1, 2, 7]) {
      expect(buildCycle(items, round).map((s) => s.text)).toEqual(['は', 'が', 'を']);
    }
  });

  it('alterna a frase de exemplo conforme a rodada', () => {
    const items = [item(1, 'は', ['私は学生です。', 'これは本です。'])];
    expect(buildCycle(items, 0)[0].sentence).toBe('私は学生です。');
    expect(buildCycle(items, 1)[0].sentence).toBe('これは本です。');
  });

  it('ignora partículas sem exemplo', () => {
    expect(buildCycle([item(1, 'は', [])], 0)).toEqual([]);
  });
});
