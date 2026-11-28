import { wordLevel, wordsToNext } from '../src/lib/level';

describe('level por palavras memorizadas', () => {
  it('cresce o custo a cada level', () => {
    expect([1, 2, 3, 4].map(wordsToNext)).toEqual([10, 15, 20, 25]);
  });

  it('começa no level 1 sem palavras', () => {
    expect(wordLevel(0)).toEqual({ level: 1, into: 0, needed: 10, ratio: 0 });
  });

  it('sobe ao completar 10 palavras', () => {
    expect(wordLevel(9)).toMatchObject({ level: 1, into: 9 });
    expect(wordLevel(10)).toMatchObject({ level: 2, into: 0, needed: 15 });
    expect(wordLevel(24)).toMatchObject({ level: 2, into: 14 });
    expect(wordLevel(25)).toMatchObject({ level: 3, into: 0, needed: 20 });
  });

  it('ignora valores negativos ou fracionados', () => {
    expect(wordLevel(-5).level).toBe(1);
    expect(wordLevel(10.9).level).toBe(2);
  });
});
