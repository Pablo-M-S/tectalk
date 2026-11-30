import { lessonXp, storyScore, storyXp, uniqueResults } from '../src/core/xp-rules';

describe('regras de XP', () => {
  it('lição perfeita rende base, acertos e bônus', () => {
    expect(lessonXp(4, 1, 0)).toBe(19);
  });

  it('refazer rende um quarto, no mínimo 1', () => {
    expect(lessonXp(4, 1, 1)).toBe(5);
    expect(lessonXp(0, 0, 3)).toBe(3);
  });

  it('um termo errado em qualquer tentativa conta como erro', () => {
    expect(
      uniqueResults([
        { termId: 'a', correct: true },
        { termId: 'a', correct: false },
        { termId: 'b', correct: true },
      ]),
    ).toEqual([
      { termId: 'a', correct: false },
      { termId: 'b', correct: true },
    ]);
  });

  it('história: dois pontos por acerto e bônus de perfeição', () => {
    expect(storyXp(5, 5, 0)).toBe(25);
    expect(storyXp(5, 5, 1)).toBe(7);
    expect(storyScore(3, 4)).toBe(0.75);
    expect(storyScore(0, 0)).toBe(1);
  });
});
