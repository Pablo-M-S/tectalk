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
    body: `No Meu dicionário, marque ✓ as palavras que você já sabe de cabeça. Cada ✓ enche a barra de Level aqui no topo: são ${FIRST_LEVEL_WORDS} palavras para sair do Level 1. Toque em Entendi e depois no botão que vai ficar destacado: ele leva ao Meu dicionário.`,
  },
];

/** Mesmas páginas das lições para o botão de ajuda, sem o pedido de tocar no botão destacado. */
export const lessonsHelpTour: TourSlide[] = lessonsTour.map((slide, i) =>
  i === lessonsTour.length - 1 ? { ...slide, body: slide.body.replace(/ Toque em Entendi.*$/, '') } : slide,
);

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

export const alphabetsTour: TourSlide[] = [
  {
    icons: ['language-outline'],
    title: 'Três escritas em uma frase',
    body: 'O japonês mistura hiragana, katakana e kanji na mesma frase. Hiragana e katakana são alfabetos de sons: cada letra vale uma sílaba, como あ = a e か = ka. Cada um tem 46 caracteres básicos.',
  },
  {
    icons: ['text-outline'],
    title: 'Hiragana: a base',
    body: 'Escreve as palavras japonesas e toda a gramática: partículas, terminações de verbos e adjetivos. Quase toda frase tem hiragana, por isso ele vem primeiro. Exemplo: ありがとう.',
  },
  {
    icons: ['globe-outline'],
    title: 'Katakana: palavras de fora',
    body: 'Escreve palavras estrangeiras, nomes e termos técnicos, como ソフトウェア (software) e カテーテル (cateter). Como o TecTalk ensina o vocabulário da sua profissão, você vai encontrar muito katakana.',
  },
  {
    icons: ['link-outline'],
    title: 'Por que aprender os dois',
    body: 'Uma frase comum usa tudo junto: 私はソフトウェアを使います (“eu uso software”). Sem os dois alfabetos você não lê nem a frase mais simples. Comece pelo hiragana, uma lição por dia.',
  },
];

export const particlesTour: TourSlide[] = [
  {
    icons: ['chatbubble-ellipses-outline'],
    title: 'O que são as partículas',
    body: 'Partículas (助詞) são palavrinhas que vêm depois de outra palavra e mostram o papel dela na frase. O japonês não tem preposições como “de”, “em” e “para”: quem faz esse trabalho são elas. Em 私は学生です, a partícula は marca o tópico.',
  },
  {
    icons: ['lock-open-outline', 'checkmark-circle'],
    title: 'Uma de cada vez',
    body: 'Você começa pela primeira partícula. Quando marcar ✓ a atual como memorizada, a próxima é liberada. Cada partícula memorizada conta como uma palavra na barra de Level.',
  },
  {
    icons: ['repeat-outline'],
    title: 'O exercício é um ciclo',
    body: 'Ao tocar em Praticar, o exercício sempre começa pela primeira partícula que você aprendeu e segue em ordem até a última liberada. Não dá para começar do meio: o que você já aprendeu nunca fica para trás.',
  },
  {
    icons: ['create-outline'],
    title: 'Como responder',
    body: 'Cada frase vem com uma partícula faltando (＿) e a tradução. Digite a partícula em hiragana ou em romaji, como wa para は. Errou? O app mostra a resposta e a explicação, e você segue em frente.',
  },
];

export const gameTour: TourSlide[] = [
  {
    icons: ['game-controller-outline'],
    title: 'Cansado dos mesmos tipos de lições?',
    body: 'Que tal aprender jogando? O TecTalk tem um jogo em pixel art, para treinar o vocabulário de um jeito diferente.',
  },
  {
    icons: ['map-outline', 'game-controller-outline'],
    title: 'Um mapa de fases',
    body: 'No jogo você escolhe uma fase no mapa, entra no cenário e explora. Cada fase tem um desafio com as palavras que você estuda.',
  },
  {
    icons: ['school-outline', 'lock-open-outline'],
    title: 'Aprender e jogar andam juntos',
    body: 'As fases do jogo acompanham o seu avanço nas lições e nos exercícios. Estudando, você abre os próximos passos; sem estudar, o caminho não avança.',
  },
  {
    icons: ['hand-left-outline'],
    title: 'Pronto para jogar?',
    body: 'O jogo fica sempre aqui, na aba Jogo. Toque no ícone destacado ou no botão abaixo para dar uma olhada.',
  },
];
