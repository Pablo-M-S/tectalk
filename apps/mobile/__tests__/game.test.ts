import { BRAIN_STAGES, nodeState } from '../src/game/brain';
import { SCENES, blockAt, exitAt, facedBlock, isWalkable } from '../src/game/maps';

describe('cenários do jogo', () => {
  it('o ponto de partida de cada cena é andável', () => {
    for (const scene of Object.values(SCENES)) {
      expect(isWalkable(scene, scene.spawn.col, scene.spawn.row)).toBe(true);
    }
  });

  it('paredes, móveis e bordas bloqueiam', () => {
    const quarto = SCENES.bedroom;
    expect(isWalkable(quarto, 5, 0)).toBe(false);
    expect(isWalkable(quarto, 5, 1)).toBe(false);
    expect(isWalkable(quarto, 0, 3)).toBe(false); // cama
    expect(isWalkable(quarto, -1, 4)).toBe(false);
    expect(isWalkable(quarto, 10, 4)).toBe(false);
    expect(isWalkable(quarto, 4, 4)).toBe(true);
  });

  it('as portas se ligam nas duas pontas e podem ser pisadas', () => {
    const { bedroom, living } = SCENES;
    const saida = exitAt(bedroom, 8, 9)!;
    expect(isWalkable(bedroom, saida.col, saida.row)).toBe(true);
    expect(saida.to).toBe('living');
    expect(isWalkable(living, saida.arrive.col, saida.arrive.row)).toBe(true);
    const volta = exitAt(living, 8, 1)!;
    expect(volta.to).toBe('bedroom');
    expect(isWalkable(bedroom, volta.arrive.col, volta.arrive.row)).toBe(true);
  });

  it('todo ponto onde se chega por uma porta tem uma saída ao lado', () => {
    const { bedroom, living } = SCENES;
    expect(exitAt(bedroom, 8, 9 )).toBeDefined();
    expect(facedBlock(living, 8, 2, 'up')).toBeUndefined();
    expect(exitAt(living, 8, 1)).toBeDefined();
  });

  it('interagir pega o objeto que está à frente', () => {
    const quarto = SCENES.bedroom;
    expect(facedBlock(quarto, 5, 2, 'up')?.id).toBe('shelf');
    expect(facedBlock(quarto, 2, 3, 'left')?.id).toBe('bed');
    expect(facedBlock(quarto, 4, 4, 'down')).toBeUndefined();
  });

  it('nenhum móvel cobre as portas nem o ponto de partida', () => {
    for (const scene of Object.values(SCENES)) {
      for (const e of scene.exits) expect(blockAt(scene, e.col, e.row)).toBeUndefined();
      expect(blockAt(scene, scene.spawn.col, scene.spawn.row)).toBeUndefined();
    }
  });

  it('os móveis ficam dentro do mapa', () => {
    for (const scene of Object.values(SCENES)) {
      for (const b of scene.blocks) {
        expect(b.col + b.w).toBeLessThanOrEqual(scene.cols);
        expect(b.row + b.h).toBeLessThanOrEqual(scene.rows);
      }
    }
  });

  it('da sala dá para chegar em todas as áreas livres a partir da porta', () => {
    const scene = SCENES.living;
    const seen = new Set<string>(['8,2']);
    const queue: [number, number][] = [[8, 2]];
    while (queue.length) {
      const [c, r] = queue.shift()!;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${c + dc},${r + dr}`;
        if (!seen.has(key) && isWalkable(scene, c + dc, r + dr)) {
          seen.add(key);
          queue.push([c + dc, r + dr]);
        }
      }
    }
    let free = 0;
    for (let r = 0; r < scene.rows; r++) for (let c = 0; c < scene.cols; c++) if (isWalkable(scene, c, r)) free++;
    expect(seen.size).toBe(free);
  });
});

describe('mapa do cérebro', () => {
  it('começa com três pontos e só o primeiro liberado', () => {
    expect(BRAIN_STAGES[0].nodes).toHaveLength(3);
    expect([0, 1, 2].map((i) => nodeState(i, []))).toEqual(['current', 'locked', 'locked']);
  });

  it('concluir um ponto libera o próximo', () => {
    expect([0, 1, 2].map((i) => nodeState(i, [0]))).toEqual(['done', 'current', 'locked']);
    expect([0, 1, 2].map((i) => nodeState(i, [0, 1, 2]))).toEqual(['done', 'done', 'done']);
  });
});
