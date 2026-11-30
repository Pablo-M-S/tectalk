import { opSchema, opTime, pushSchema } from './sync.ops';

const id = '11111111-1111-4111-8111-111111111111';
const term = '22222222-2222-4222-8222-222222222222';
const at = '2026-11-30T12:00:00.000Z';

describe('operações da fila offline', () => {
  it('aceita cada tipo de operação', () => {
    const results = [{ termId: term, correct: true }];
    expect(opSchema.safeParse({ id, at, kind: 'level', levelId: term, results }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'lesson', lessonId: term, results }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'review', slug: 'direito-pt-en', results }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'story', storyId: term, correct: 4 }).success).toBe(true);
  });

  it('aceita as operações de caderno, dicionário e partículas', () => {
    expect(opSchema.safeParse({ id, at, kind: 'notebook_touch', slug: 'x', termId: term, answer: 'appeal' }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'notebook_master', slug: 'x', termId: term }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'mark', slug: 'x', termId: term, memorized: false }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'particle_memorize', termId: term }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'particle_practice', correct: 2, total: 3 }).success).toBe(true);
    expect(opSchema.safeParse({ id, at, kind: 'notebook_touch', slug: 'x', termId: term, answer: 'a'.repeat(121) }).success).toBe(false);
  });

  it('recusa operação sem resultados ou com id inválido', () => {
    expect(opSchema.safeParse({ id, at, kind: 'level', levelId: term, results: [] }).success).toBe(false);
    expect(opSchema.safeParse({ id: 'x', at, kind: 'story', storyId: term, correct: 1 }).success).toBe(false);
    expect(opSchema.safeParse({ id, at, kind: 'outra' }).success).toBe(false);
  });

  it('limita o lote a 50 operações', () => {
    expect(pushSchema.safeParse({ ops: new Array(51).fill({}) }).success).toBe(false);
    expect(pushSchema.safeParse({ ops: [{}] }).success).toBe(true);
  });

  it('não aceita hora no futuro', () => {
    const now = new Date('2026-11-30T12:00:00.000Z');
    expect(opTime('2026-12-25T00:00:00.000Z', now)).toEqual(now);
    expect(opTime('2026-11-29T10:00:00.000Z', now)).toEqual(new Date('2026-11-29T10:00:00.000Z'));
  });
});
