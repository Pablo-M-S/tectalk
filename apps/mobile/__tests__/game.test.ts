import { BRAIN_STAGES, nodeState } from '../src/game/brain';
import { SCENES, canStand, exitAt, feetBox, moveWithSlide, thingAhead, type Scene } from '../src/game/maps';

/** Anda por todo o cenário em passos de 8 px a partir do ponto de partida e conta o que alcançou. */
function reach(scene: Scene, from: { x: number; y: number }) {
  const seen = new Set<string>([`${from.x},${from.y}`]);
  const queue = [from];
  const STEP = 8;
  while (queue.length) {
    const { x, y } = queue.shift()!;
    for (const [dx, dy] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (!seen.has(key) && canStand(scene, nx, ny)) {
        seen.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

describe('cenários do jogo', () => {
  it('o ponto de partida e as chegadas são pisáveis', () => {
    for (const scene of Object.values(SCENES)) {
      expect(canStand(scene, scene.spawn.x, scene.spawn.y)).toBe(true);
      for (const e of scene.exits) {
        const outro = SCENES[e.to];
        expect(canStand(outro, e.arrive.x, e.arrive.y)).toBe(true);
      }
    }
  });

  it('paredes, móveis e bordas bloqueiam', () => {
    const quarto = SCENES.bedroom;
    expect(canStand(quarto, 640, 100)).toBe(false); // parede
    expect(canStand(quarto, 280, 300)).toBe(false); // cama
    expect(canStand(quarto, 10, 400)).toBe(false); // fora do mapa útil
    expect(canStand(quarto, 640, 440)).toBe(true);
  });

  it('as escadas ligam os dois cenários nas duas pontas', () => {
    const { bedroom, living } = SCENES;
    const ida = bedroom.exits[0];
    expect(ida.to).toBe('living');
    expect(exitAt(bedroom, 690, 740)).toBe(ida);
    expect(exitAt(bedroom, 690, 440)).toBeUndefined();
    const volta = living.exits[0];
    expect(volta.to).toBe('bedroom');
    expect(exitAt(living, 690, 740)).toBe(volta);
    // a chegada fica fora da zona da escada, senão voltaria sozinha
    expect(exitAt(living, ida.arrive.x, ida.arrive.y)).toBeUndefined();
    expect(exitAt(bedroom, volta.arrive.x, volta.arrive.y)).toBeUndefined();
  });

  it('da chegada se alcança a escada e todo o chão livre fica conectado', () => {
    for (const scene of Object.values(SCENES)) {
      const seen = reach(scene, { x: scene.spawn.x, y: scene.spawn.y });
      const temEscada = [...seen].some((k) => {
        const [x, y] = k.split(',').map(Number);
        return exitAt(scene, x, y) !== undefined;
      });
      expect(temEscada).toBe(true);
      expect(seen.size).toBeGreaterThan(1200);
    }
  });

  it('escorrega pela parede em vez de travar', () => {
    const quarto = SCENES.bedroom;
    const antes = { x: 640, y: 250 };
    const depois = moveWithSlide(quarto, antes.x, antes.y, 6, -10);
    expect(depois.x).toBe(646);
    expect(depois.y).toBe(250);
  });

  it('interagir pega o que está à frente', () => {
    const quarto = SCENES.bedroom;
    // encostada no lado direito da cama, olhando para ela
    expect(thingAhead(quarto, 385, 300, 'left')?.id).toBe('bed');
    // no meio do quarto não há nada ao alcance
    expect(thingAhead(quarto, 640, 440, 'up')).toBeUndefined();
    expect(thingAhead(SCENES.living, 700, 700, 'up')).toBeUndefined();
  });

  it('a caixa dos pés fica ancorada no ponto', () => {
    const box = feetBox(100, 200);
    expect(box.x1 - box.x0).toBe(40);
    expect(box.y1).toBe(200);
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
