import type { Ionicons } from '@expo/vector-icons';

export interface TourSlide {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
}

export const lessonsTour: TourSlide[] = [
  {
    icon: 'school-outline',
    title: 'Bem-vindo ao TecTalk',
    body: 'Aqui você aprende o vocabulário formal da sua profissão. Cada área tem unidades, e cada unidade tem lições.',
  },
  {
    icon: 'layers-outline',
    title: 'Lições e níveis',
    body: 'Toda lição é dividida em níveis curtos, com 3 ou 4 termos do mesmo tipo. Conclua um nível para avançar e abrir as próximas lições.',
  },
  {
    icon: 'extension-puzzle-outline',
    title: 'Tipos de exercício',
    body: 'Você vai escolher a resposta certa, associar pares, escrever o termo, completar frases e montar frases profissionais. Alguns pedem para montar o termo por raízes ou sílabas, ou para escolher o jeito formal de dizer algo.',
  },
  {
    icon: 'flame-outline',
    title: 'XP e dias seguidos',
    body: 'Cada exercício rende XP. Estudar todo dia mantém sua sequência. A aba Revisão traz de volta os termos na hora certa para você não esquecer.',
  },
  {
    icon: 'create-outline',
    title: 'Caderno de memorização',
    body: 'Quer fixar de verdade? Abra o caderno aqui embaixo: ele separa poucas palavras por vez para você escrever ao longo do dia.',
  },
];

export const notebookTour = (touchesPerDay: number): TourSlide[] => [
  {
    icon: 'create-outline',
    title: 'Poucas palavras por vez',
    body: 'O caderno mostra um pequeno lote de palavras. Quando você dominar todas, novas palavras aparecem sozinhas.',
  },
  {
    icon: 'time-outline',
    title: 'Escreva ao longo do dia',
    body: `Escreva cada palavra ${touchesPerDay} vezes por dia, espaçadas. A primeira vez é olhando a palavra; nas outras, de memória. As bolinhas mostram quantas você já fez hoje.`,
  },
  {
    icon: 'refresh-outline',
    title: 'Errou? Sem problema',
    body: 'Se errar, o app mostra a palavra certa. Se esquecer de vez, você recomeça olhando a palavra de novo.',
  },
  {
    icon: 'checkmark-done-outline',
    title: 'Já sabe a palavra?',
    body: 'Toque na palavra e escolha “Tenho certeza que memorizei”. Ela sai do caderno e passa para a revisão espaçada.',
  },
];
