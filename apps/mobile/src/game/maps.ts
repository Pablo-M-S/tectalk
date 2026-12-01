export type Dir = 'up' | 'down' | 'left' | 'right';
export type SceneId = 'bedroom' | 'living';

/** Retângulo em pixels da imagem do cenário. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Thing {
  id: string;
  name: string;
  /** O que a personagem diz ao interagir. */
  text: string;
  rect: Rect;
}

export interface Exit {
  zone: Rect;
  to: SceneId;
  arrive: { x: number; y: number; facing: Dir };
}

export interface Scene {
  id: SceneId;
  name: string;
  width: number;
  height: number;
  image: number;
  /** Onde os pés da personagem não podem pisar. */
  solid: Rect[];
  things: Thing[];
  exits: Exit[];
  spawn: { x: number; y: number; facing: Dir };
}

/** Os pés ocupam uma caixa de FEET_W x FEET_H terminando no ponto (x, y). */
export const FEET_W = 40;
export const FEET_H = 14;

const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
const thing = (id: string, name: string, text: string, rect: Rect): Thing => ({ id, name, text, rect });

const W = 1376;
const H = 768;

/** Contorno comum aos dois cenários: a escada do meio embaixo é a única passagem. */
const FRAME_BOTTOM: Rect[] = [r(0, 690, 598, H), r(782, 690, W, H), r(0, 752, W, H)];
const STAIRS = r(598, 716, 782, H);

export const SCENES: Record<SceneId, Scene> = {
  bedroom: {
    id: 'bedroom',
    name: 'Quarto',
    width: W,
    height: H,
    image: require('../../assets/game/bedroom.png'),
    solid: [
      r(0, 0, W, 232),
      r(0, 0, 168, H),
      r(168, 232, 205, 405),
      r(1195, 0, W, H),
      r(1172, 0, W, 332),
      ...FRAME_BOTTOM,
      r(200, 190, 362, 400), // cama
      r(690, 205, 762, 290), // mesinha
      r(762, 190, 808, 332), // gabinete
      r(810, 140, 1042, 335), // escrivaninha
      r(905, 288, 985, 385), // cadeira
      r(1035, 70, 1172, 332), // estante e gavetas
      r(160, 530, 312, 690), // TV
      r(328, 592, 432, 690), // videogame
      r(435, 535, 543, 690), // estante baixa
      r(545, 570, 612, 680), // planta
      r(865, 565, 940, 684), // planta
      r(943, 535, 1092, 690), // cômoda
      r(1135, 478, 1200, 690), // espelho
    ],
    things: [
      thing('bed', 'Cama', 'Sua cama. Todo dia de estudo começa aqui.', r(200, 190, 362, 400)),
      thing('nightstand', 'Mesinha', 'Uma mesinha com um copo de água.', r(690, 205, 762, 290)),
      thing('pc', 'Computador', 'O computador da sua nova carreira.', r(762, 140, 1042, 335)),
      thing('chair', 'Cadeira', 'Uma cadeira bem confortável.', r(905, 288, 985, 385)),
      thing('shelf', 'Estante', 'Livros e muitos termos esperando por você.', r(1035, 70, 1172, 332)),
      thing('tv', 'Televisão', 'A TV está desligada por enquanto.', r(160, 530, 312, 690)),
      thing('console', 'Videogame', 'Um videogame antigo, de pausa para o café.', r(328, 592, 432, 690)),
      thing('books', 'Estante', 'Dicionários e cadernos.', r(435, 535, 543, 690)),
      thing('plantA', 'Planta', 'Ela está bem cuidada.', r(545, 570, 612, 680)),
      thing('plantB', 'Planta', 'Ela está bem cuidada.', r(865, 565, 940, 684)),
      thing('dresser', 'Cômoda', 'Roupas dobradas e uma gaveta emperrada.', r(943, 535, 1092, 690)),
      thing('mirror', 'Espelho', 'Hoje você está com cara de quem vai aprender muito.', r(1135, 478, 1200, 690)),
    ],
    exits: [{ zone: STAIRS, to: 'living', arrive: { x: 690, y: 700, facing: 'up' } }],
    spawn: { x: 640, y: 440, facing: 'down' },
  },
  living: {
    id: 'living',
    name: 'Cozinha e sala',
    width: W,
    height: H,
    image: require('../../assets/game/living.png'),
    solid: [
      r(0, 0, W, 232),
      r(0, 0, 645, 335),
      r(0, 0, 148, H),
      r(1192, 0, W, H),
      ...FRAME_BOTTOM,
      r(148, 205, 268, 432), // bancada
      r(172, 425, 235, 520), // lixeira
      r(148, 566, 228, 690), // planta
      r(318, 428, 470, 590), // mesa de jantar
      r(248, 480, 308, 552), // cadeira
      r(480, 478, 538, 552), // cadeira
      r(360, 402, 428, 440), // cadeira
      r(360, 578, 425, 652), // cadeira
      r(858, 205, 1088, 336), // sofá
      r(1098, 190, 1172, 312), // planta
      r(765, 318, 852, 505), // poltrona
      r(1125, 320, 1192, 535), // TV de lado
      r(944, 580, 1096, 690), // rack
      r(1110, 585, 1225, 690), // videogame
      r(865, 565, 940, 684), // planta
    ],
    things: [
      thing('counter', 'Pia', 'A bancada está limpa e organizada.', r(148, 205, 420, 432)),
      thing('stove', 'Fogão', 'O cheiro de comida boa vem daqui.', r(425, 190, 538, 335)),
      thing('fridge', 'Geladeira', 'Tem de tudo um pouco.', r(540, 120, 645, 335)),
      thing('trash', 'Lixeira', 'Nada de interessante aqui.', r(172, 425, 235, 520)),
      thing('plantC', 'Planta', 'Ela está bem cuidada.', r(148, 566, 228, 690)),
      thing('table', 'Mesa', 'A mesa de jantar da casa.', r(318, 402, 538, 652)),
      thing('sofa', 'Sofá', 'Um sofá macio.', r(858, 205, 1088, 336)),
      thing('plantD', 'Planta', 'Ela está bem cuidada.', r(1098, 190, 1172, 312)),
      thing('armchairL', 'Poltrona', 'Ótima para ler.', r(765, 318, 852, 505)),
      thing('tvSide', 'Televisão', 'Uma TV de tubo, ainda funciona.', r(1125, 320, 1192, 535)),
      thing('rack', 'Rack', 'Um rack baixo de madeira.', r(944, 580, 1096, 690)),
      thing('console2', 'Videogame', 'Outro videogame antigo.', r(1110, 585, 1225, 690)),
      thing('plantE', 'Planta', 'Ela está bem cuidada.', r(865, 565, 940, 684)),
    ],
    exits: [{ zone: STAIRS, to: 'bedroom', arrive: { x: 690, y: 700, facing: 'up' } }],
    spawn: { x: 690, y: 700, facing: 'up' },
  },
};

const hits = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

/** A caixa dos pés quando a personagem está em (x, y). */
export function feetBox(x: number, y: number): Rect {
  return { x0: x - FEET_W / 2, y0: y - FEET_H, x1: x + FEET_W / 2, y1: y };
}

export function canStand(scene: Scene, x: number, y: number): boolean {
  const box = feetBox(x, y);
  if (box.x0 < 0 || box.y0 < 0 || box.x1 > scene.width || box.y1 > scene.height) return false;
  return !scene.solid.some((s) => hits(box, s));
}

/** Anda (dx, dy) e, se bater, escorrega pelo eixo que estiver livre. */
export function moveWithSlide(scene: Scene, x: number, y: number, dx: number, dy: number): { x: number; y: number } {
  if (canStand(scene, x + dx, y + dy)) return { x: x + dx, y: y + dy };
  if (dx !== 0 && canStand(scene, x + dx, y)) return { x: x + dx, y };
  if (dy !== 0 && canStand(scene, x, y + dy)) return { x, y: y + dy };
  return { x, y };
}

export function exitAt(scene: Scene, x: number, y: number): Exit | undefined {
  return scene.exits.find((e) => x >= e.zone.x0 && x <= e.zone.x1 && y >= e.zone.y0 && y <= e.zone.y1);
}

export const PROBE_REACH = [22, 44];
const PAD = 10;

/** O que está à frente de quem está em (x, y) olhando para `facing`. */
export function thingAhead(scene: Scene, x: number, y: number, facing: Dir): Thing | undefined {
  for (const reach of PROBE_REACH) {
    const px = facing === 'left' ? x - FEET_W / 2 - reach : facing === 'right' ? x + FEET_W / 2 + reach : x;
    const py = facing === 'up' ? y - FEET_H - reach : facing === 'down' ? y + reach : y - FEET_H / 2;
    const found = scene.things.find(
      (t) => px >= t.rect.x0 - PAD && px <= t.rect.x1 + PAD && py >= t.rect.y0 - PAD && py <= t.rect.y1 + PAD,
    );
    if (found) return found;
  }
  return undefined;
}

export const DIR_VEC: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
