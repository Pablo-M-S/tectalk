import { planDownloads } from '../src/sync/plan';

const track = (slug: string, version: number, targetLanguage = 'EN') => ({ slug, version, targetLanguage });

describe('planDownloads', () => {
  it('baixa o que o aparelho ainda não tem', () => {
    expect(planDownloads([track('a', 1), track('b', 1)], { a: 1 })).toEqual([track('b', 1)]);
  });

  it('baixa de novo quando a versão do servidor mudou', () => {
    expect(planDownloads([track('a', 3)], { a: 2 })).toEqual([track('a', 3)]);
  });

  it('não baixa nada quando tudo está em dia', () => {
    expect(planDownloads([track('a', 2), track('b', 5)], { a: 2, b: 5 })).toEqual([]);
  });

  it('começa pelo idioma que a pessoa estuda', () => {
    const plan = planDownloads([track('x', 1, 'JA'), track('y', 1, 'EN'), track('z', 1, 'DE')], {}, 'EN');
    expect(plan.map((t) => t.slug)).toEqual(['y', 'x', 'z']);
  });
});
