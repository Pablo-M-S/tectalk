import { currentId, unlockedCount } from '../src/core/particles-rules';

const order = ['a', 'b', 'c', 'd'];

describe('liberação das partículas', () => {
  it('começa com a primeira liberada', () => {
    expect(unlockedCount(order, new Set())).toBe(1);
    expect(currentId(order, new Set())).toBe('a');
  });

  it('libera a próxima ao memorizar a atual', () => {
    expect(unlockedCount(order, new Set(['a']))).toBe(2);
    expect(currentId(order, new Set(['a']))).toBe('b');
    expect(unlockedCount(order, new Set(['a', 'b']))).toBe(3);
  });

  it('não pula etapas se houver marcas fora de ordem', () => {
    expect(unlockedCount(order, new Set(['b', 'c']))).toBe(1);
    expect(currentId(order, new Set(['b', 'c']))).toBe('a');
  });

  it('libera tudo e não há atual quando todas foram memorizadas', () => {
    const all = new Set(order);
    expect(unlockedCount(order, all)).toBe(4);
    expect(currentId(order, all)).toBeNull();
  });

  it('lida com lista vazia', () => {
    expect(unlockedCount([], new Set())).toBe(0);
    expect(currentId([], new Set())).toBeNull();
  });
});
