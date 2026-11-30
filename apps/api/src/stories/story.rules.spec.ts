import { countInteractions, storyBodySchema, storyProblems } from './story.schema';
import { storyScore, storyXp } from './story.rules';

const base = {
  titlePt: 'Teste',
  characters: [
    { id: 'ana', name: 'Ana', emoji: '👩', gender: 'female' as const, color: '#112233' },
    { id: 'leo', name: 'Leo', emoji: '👨', gender: 'male' as const, color: '#445566' },
  ],
};

const say = (speaker: string, text: string, gap?: string[]) => ({
  type: 'say' as const,
  speaker,
  pt: 'tradução',
  chunks: gap ? [{ t: 'a ' }, { t: text, pt: 'x', options: gap }] : [{ t: text, pt: 'x' }],
});

describe('histórias: XP', () => {
  it('primeira conclusão paga base + 2 por acerto, com bônus se perfeita', () => {
    expect(storyXp(3, 4, 0)).toBe(16);
    expect(storyXp(4, 4, 0)).toBe(23);
  });

  it('refazer rende uma parte, nunca zero', () => {
    expect(storyXp(4, 4, 1)).toBe(6);
    expect(storyXp(0, 4, 5)).toBe(3);
  });

  it('a nota fica entre 0 e 1', () => {
    expect(storyScore(3, 4)).toBe(0.75);
    expect(storyScore(9, 4)).toBe(1);
    expect(storyScore(0, 0)).toBe(1);
  });
});

describe('histórias: roteiro', () => {
  const lines = [
    say('ana', 'one'),
    say('leo', 'two'),
    say('ana', 'valve', ['valve', 'door', 'chair']),
    say('leo', 'three'),
    say('ana', 'heart', ['heart', 'hand', 'foot']),
    { type: 'question' as const, prompt: 'Q?', promptPt: 'P?', options: ['a', 'b'], correct: 1 },
  ];

  it('aceita um roteiro correto', () => {
    const body = storyBodySchema.parse({ ...base, lines });
    expect(storyProblems({ slug: 's', ...body })).toEqual([]);
    expect(countInteractions(body.lines)).toBe(3);
  });

  it('acusa personagem inexistente', () => {
    const body = storyBodySchema.parse({ ...base, lines: [say('zed', 'x'), ...lines.slice(1)] });
    expect(storyProblems({ slug: 's', ...body }).join()).toContain('zed');
  });

  it('acusa lacuna cujas opções não trazem a resposta', () => {
    const wrong = say('ana', 'valve', ['door', 'chair', 'table']);
    const body = storyBodySchema.parse({ ...base, lines: [lines[0], lines[1], wrong, ...lines.slice(3)] });
    expect(storyProblems({ slug: 's', ...body }).join()).toContain('valve');
  });

  it('acusa pergunta com resposta fora das opções', () => {
    const bad = { type: 'question' as const, prompt: 'Q?', promptPt: 'P?', options: ['a', 'b'], correct: 2 };
    const body = storyBodySchema.parse({ ...base, lines: [...lines.slice(0, 5), bad] });
    expect(storyProblems({ slug: 's', ...body }).join()).toContain('fora das opções');
  });
});
