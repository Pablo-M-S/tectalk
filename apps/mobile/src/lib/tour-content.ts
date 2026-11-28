import type { Ionicons } from '@expo/vector-icons';
import { FIRST_LEVEL_WORDS } from './level';

type IconName = keyof typeof Ionicons.glyphMap;

export interface TourSlide {
  /** Um ou mais ícones; vários aparecem em sequência, ligados por setas. */
  icons: IconName[];
  title: string;
  body: string;
}

export const lessonsTour: TourSlide[] = [
  {
    icons: ['school-outline'],
    title: 'Bem-vindo ao TecTalk',
    body: 'Aqui você aprende o vocabulário formal da sua profissão. Cada área tem unidades, e cada unidade tem lições.',
  },
  {
    icons: ['layers-outline'],
    title: 'Lições e níveis',
    body: 'Toda lição é dividida em níveis curtos, com 3 ou 4 termos do mesmo tipo. Conclua um nível para avançar e abrir as próximas lições.',
  },
  {
    icons: ['extension-puzzle-outline'],
    title: 'Tipos de exercício',
    body: 'Você vai escolher a resposta certa, associar pares, escrever o termo, completar frases e montar frases profissionais. Alguns pedem para montar o termo por raízes ou sílabas, ou para escolher o jeito formal de dizer algo.',
  },
  {
    icons: ['create-outline'],
    title: 'Caderno de memorização',
    body: 'Quer fixar de verdade? Abra o caderno: ele separa poucas palavras por vez para você escrever ao longo do dia.',
  },
  {
    icons: ['play', 'book'],
    title: 'As lições alimentam o dicionário',
    body: 'Toda palavra que você estuda em lições, desafios e no caderno entra no Meu dicionário. As que ainda não apareceram em nenhum exercício não são mostradas lá.',
  },
  {
    icons: ['book', 'checkmark-circle', 'ribbon'],
    title: 'Marque ✓ e suba de Level',
    body: `No Meu dicionário, marque ✓ as palavras que você já sabe de cabeça. Cada ✓ enche a barra de Level aqui no topo: são ${FIRST_LEVEL_WORDS} palavras para sair do Level 1. Toque em Entendi e depois no botão que vai ficar destacado.`,
  },
];

export const notebookTour = (touchesPerDay: number): TourSlide[] => [
  {
    icons: ['create-outline'],
    title: 'Poucas palavras por vez',
    body: 'O caderno mostra um pequeno lote de palavras. Quando você dominar todas, novas palavras aparecem sozinhas.',
  },
  {
    icons: ['time-outline'],
    title: 'Escreva ao longo do dia',
    body: `Escreva cada palavra ${touchesPerDay} vezes por dia, espaçadas. A primeira vez é olhando a palavra; nas outras, de memória. As bolinhas mostram quantas você já fez hoje.`,
  },
  {
    icons: ['refresh-outline'],
    title: 'Errou? Sem problema',
    body: 'Se errar, o app mostra a palavra certa. Se esquecer de vez, você recomeça olhando a palavra de novo.',
  },
  {
    icons: ['checkmark-done-outline', 'book'],
    title: 'Já sabe a palavra?',
    body: 'Toque na palavra e escolha “Tenho certeza que memorizei”. Ela sai do caderno, passa para a revisão espaçada e ganha ✓ no Meu dicionário.',
  },
];

export const dictionaryTour: TourSlide[] = [
  {
    icons: ['book'],
    title: 'O que é o Meu dicionário',
    body: 'Aqui ficam as palavras que você já estudou nas lições, nos desafios e no caderno de memorização. Palavras que ainda não apareceram em nenhum exercício não são mostradas.',
  },
  {
    icons: ['ellipse-outline', 'checkmark-circle'],
    title: 'Marque o que você memorizou',
    body: 'Toque no círculo ao lado da palavra para marcar ✓. Mudou de ideia? Toque de novo para desmarcar. As palavras que você dá como memorizadas no caderno já chegam marcadas.',
  },
  {
    icons: ['checkmark-circle', 'ribbon'],
    title: 'A barra de Level',
    body: `Cada palavra com ✓ enche a barra de Level. Para sair do Level 1 você precisa de ${FIRST_LEVEL_WORDS} palavras, e cada Level seguinte pede um pouco mais. Use a busca e os filtros para achar uma palavra.`,
  },
];
