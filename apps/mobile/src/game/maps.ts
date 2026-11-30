export type Dir = 'up' | 'down' | 'left' | 'right';
export type SceneId = 'bedroom' | 'living';

export interface Block {
  id: string;
  name: string;
  /** O que o personagem diz ao interagir. */
  text: string;
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface Exit {
  col: number;
  row: number;
  to: SceneId;
  /** Onde o personagem chega na outra cena. */
  arrive: { col: number; row: number; facing: Dir };
}

export interface Scene {
  id: SceneId;
  name: string;
  cols: number;
  rows: number;
  image: number;
  /** Linhas inteiras de parede, onde não se anda (as portas ficam como saídas). */
  wallRows: number[];
  blocks: Block[];
  exits: Exit[];
  spawn: { col: number; row: number; facing: Dir };
}

export const DIR_VEC: Record<Dir, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

const block = (id: string, name: string, text: string, col: number, row: number, w = 1, h = 1): Block => ({
  id,
  name,
  text,
  col,
  row,
  w,
  h,
});

export const SCENES: Record<SceneId, Scene> = {
  bedroom: {
    id: 'bedroom',
    name: 'Quarto',
    cols: 10,
    rows: 10,
    image: require('../../assets/game/bedroom.png'),
    wallRows: [0, 1, 9],
    blocks: [
      block('bed', 'Cama', 'Sua cama. Todo dia de estudo começa aqui.', 0, 1, 2, 3),
      block('window', 'Janela', 'O dia lá fora está bonito.', 2, 0, 2, 2),
      block('shelf', 'Estante', 'Livros, dicionários e muitos termos esperando por você.', 4, 0, 2, 2),
      block('tv', 'Televisão', 'A TV está desligada por enquanto.', 6, 0, 2, 2),
      block('pc', 'Computador', 'O computador da sua nova carreira.', 8, 0, 2, 2),
      block('chair', 'Cadeira', 'Uma cadeira confortável.', 8, 2),
      block('plant', 'Planta', 'Ela está bem cuidada.', 9, 6),
    ],
    exits: [{ col: 8, row: 9, to: 'living', arrive: { col: 8, row: 2, facing: 'down' } }],
    spawn: { col: 3, row: 4, facing: 'down' },
  },
  living: {
    id: 'living',
    name: 'Cozinha e sala',
    cols: 10,
    rows: 12,
    image: require('../../assets/game/living.png'),
    wallRows: [0, 1, 11],
    blocks: [
      block('fridge', 'Geladeira', 'Tem de tudo um pouco.', 0, 0, 2, 3),
      block('counter', 'Pia', 'A bancada está limpa.', 2, 0, 3, 3),
      block('stove', 'Fogão', 'O cheiro de comida boa vem daqui.', 5, 0, 2, 3),
      block('kwindow', 'Janela', 'Dá para ver o céu daqui.', 7, 0, 1, 2),
      block('pantry', 'Despensa', 'Ingredientes e utensílios.', 9, 0, 1, 3),
      block('chairA', 'Cadeira', 'Uma cadeira de jantar.', 3, 3),
      block('chairC', 'Cadeira', 'Uma cadeira de jantar.', 4, 3),
      block('chairB', 'Cadeira', 'Uma cadeira de jantar.', 5, 3),
      block('table', 'Mesa', 'A mesa de jantar da casa.', 3, 4, 3, 1),
      block('lamp', 'Abajur', 'Uma luz aconchegante.', 0, 6),
      block('plant2', 'Planta', 'Ela está bem cuidada.', 0, 7),
      block('books', 'Estante', 'Mais livros por aqui.', 2, 6, 2, 2),
      block('armchair', 'Poltrona', 'Ótima para ler.', 3, 8, 2, 2),
      block('tv2', 'Televisão', 'A TV da sala.', 6, 6, 3, 2),
      block('coffee', 'Mesa de centro', 'Uma revista e uma xícara.', 7, 8, 2, 1),
      block('sofa', 'Sofá', 'Um sofá macio.', 5, 9, 5, 2),
      block('front', 'Porta da rua', 'Está trancada. Ainda não é hora de sair.', 1, 11),
    ],
    exits: [{ col: 8, row: 1, to: 'bedroom', arrive: { col: 8, row: 8, facing: 'up' } }],
    spawn: { col: 8, row: 2, facing: 'down' },
  },
};

const inside = (b: Block, col: number, row: number) =>
  col >= b.col && col < b.col + b.w && row >= b.row && row < b.row + b.h;

export function exitAt(scene: Scene, col: number, row: number): Exit | undefined {
  return scene.exits.find((e) => e.col === col && e.row === row);
}

export function blockAt(scene: Scene, col: number, row: number): Block | undefined {
  return scene.blocks.find((b) => inside(b, col, row));
}

export function isWalkable(scene: Scene, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= scene.cols || row >= scene.rows) return false;
  if (exitAt(scene, col, row)) return true;
  if (scene.wallRows.includes(row)) return false;
  return !blockAt(scene, col, row);
}

/** O que está na frente de quem olha na direção `facing`, saindo de (col, row). */
export function facedBlock(scene: Scene, col: number, row: number, facing: Dir): Block | undefined {
  const [dc, dr] = DIR_VEC[facing];
  return blockAt(scene, col + dc, row + dr);
}
