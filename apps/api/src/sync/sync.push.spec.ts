import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SyncService } from './sync.service';

const user = '33333333-3333-4333-8333-333333333333';
const term = '22222222-2222-4222-8222-222222222222';
const at = '2026-11-30T12:00:00.000Z';
const results = [{ termId: term, correct: true }];
const idOf = (n: number) => `11111111-1111-4111-8111-11111111111${n}`;

function build(overrides: { completeLevel?: jest.Mock; submit?: jest.Mock; complete?: jest.Mock } = {}) {
  const progress = { completeLevel: overrides.completeLevel ?? jest.fn().mockResolvedValue({}), completeLesson: jest.fn() };
  const reviews = { submit: overrides.submit ?? jest.fn().mockResolvedValue({}) };
  const stories = { complete: overrides.complete ?? jest.fn().mockResolvedValue({}) };
  const notebook = { touch: jest.fn().mockResolvedValue({}), master: jest.fn().mockResolvedValue({}) };
  const dictionary = { mark: jest.fn().mockResolvedValue({}) };
  const particles = { memorize: jest.fn().mockResolvedValue({}), practice: jest.fn().mockResolvedValue({}) };
  const service = new SyncService(
    {} as never,
    progress as never,
    reviews as never,
    stories as never,
    notebook as never,
    dictionary as never,
    particles as never,
  );
  return { service, progress, reviews, stories, notebook, dictionary, particles };
}

describe('SyncService.push', () => {
  it('aplica as operações em ordem e passa id e hora ao serviço', async () => {
    const { service, progress, reviews, stories } = build();
    const out = await service.push(user, [
      { id: idOf(1), at, kind: 'level', levelId: term, results },
      { id: idOf(2), at, kind: 'review', slug: 'direito-pt-en', results },
      { id: idOf(3), at, kind: 'story', storyId: term, correct: 3 },
    ]);
    expect(out.results.map((r) => r.status)).toEqual(['ok', 'ok', 'ok']);
    expect(progress.completeLevel).toHaveBeenCalledWith(user, term, results, { id: idOf(1), at: new Date(at) });
    expect(reviews.submit).toHaveBeenCalledTimes(1);
    expect(stories.complete).toHaveBeenCalledWith(user, term, 3, { id: idOf(3), at: new Date(at) });
  });

  it('operação repetida (id já aplicado) vira duplicate', async () => {
    const duplicate = new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
    const { service } = build({ completeLevel: jest.fn().mockRejectedValue(duplicate) });
    const out = await service.push(user, [{ id: idOf(1), at, kind: 'level', levelId: term, results }]);
    expect(out.results).toEqual([{ id: idOf(1), status: 'duplicate' }]);
  });

  it('conteúdo removido ou operação malformada é recusado sem derrubar o lote', async () => {
    const { service } = build({ completeLevel: jest.fn().mockRejectedValue(new NotFoundException()) });
    const out = await service.push(user, [
      { id: idOf(1), at, kind: 'level', levelId: term, results },
      { id: idOf(2), kind: 'nada' },
      { id: idOf(3), at, kind: 'story', storyId: term, correct: 2 },
    ]);
    expect(out.results.map((r) => r.status)).toEqual(['rejected', 'rejected', 'ok']);
  });

  it('erro inesperado interrompe o lote para o app tentar de novo', async () => {
    const { service } = build({ submit: jest.fn().mockRejectedValue(new Error('banco fora')) });
    await expect(service.push(user, [{ id: idOf(1), at, kind: 'review', slug: 'x', results }])).rejects.toThrow('banco fora');
  });

  it('encaminha caderno, dicionário e partículas com id e hora', async () => {
    const { service, notebook, dictionary, particles } = build();
    const mark = { id: idOf(1), at: new Date(at) };
    const out = await service.push(user, [
      { id: idOf(1), at, kind: 'notebook_touch', slug: 'direito-pt-en', termId: term, answer: 'appeal' },
      { id: idOf(2), at, kind: 'notebook_master', slug: 'direito-pt-en', termId: term },
      { id: idOf(3), at, kind: 'mark', slug: 'direito-pt-en', termId: term, memorized: true },
      { id: idOf(4), at, kind: 'particle_memorize', termId: term },
      { id: idOf(5), at, kind: 'particle_practice', correct: 3, total: 4 },
    ]);
    expect(out.results.map((r) => r.status)).toEqual(['ok', 'ok', 'ok', 'ok', 'ok']);
    expect(notebook.touch).toHaveBeenCalledWith(user, 'direito-pt-en', { termId: term, answer: 'appeal' }, mark);
    expect(notebook.master).toHaveBeenCalledTimes(1);
    expect(dictionary.mark).toHaveBeenCalledWith(user, 'direito-pt-en', term, true, { id: idOf(3), at: new Date(at) });
    expect(particles.memorize).toHaveBeenCalledWith(user, term, { id: idOf(4), at: new Date(at) });
    expect(particles.practice).toHaveBeenCalledWith(user, { correct: 3, total: 4 }, { id: idOf(5), at: new Date(at) });
  });
});
