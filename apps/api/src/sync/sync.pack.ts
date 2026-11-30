/** Formato do pacote de uma trilha, como o app o grava no banco do celular. */
export interface PackLocale {
  text: string;
  definition: string;
  informalForms: string[];
  partOfSpeech: string;
  ipa: string | null;
  romanization: string | null;
  usageNote: string | null;
  collocations: string[];
}

export interface PackTerm {
  id: string;
  slug: string;
  domain: string;
  locales: Record<string, PackLocale>;
  examples: {
    id: string;
    sentence: string;
    answer: string;
    documentType: string | null;
    translation: string | null;
    reading: string | null;
  }[];
  segments: { position: number; segment: string; morphemeId: string }[];
}

export interface PackLevel {
  id: string;
  position: number;
  title: string | null;
  termIds: string[];
}

export interface PackLesson {
  id: string;
  slug: string;
  title: string;
  position: number;
  termIds: string[];
  levels: PackLevel[];
}

export interface PackUnit {
  id: string;
  slug: string;
  title: string;
  position: number;
  lessons: PackLesson[];
}

export interface TrackPack {
  version: number;
  track: {
    id: string;
    slug: string;
    title: string;
    description: string;
    profession: string;
    sourceLanguage: string;
    targetLanguage: string;
    position: number;
  };
  units: PackUnit[];
  terms: PackTerm[];
  morphemes: { id: string; form: string; kind: string; origin: string; meanings: unknown }[];
  stories: { id: string; lessonId: string; slug: string; title: string; position: number; content: unknown }[];
}

export interface Manifest {
  tracks: { slug: string; targetLanguage: string; version: number }[];
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Retrato do progresso do usuário, que o app guarda no celular para abrir sem esperar o servidor. */
export interface ProgressSnapshot {
  stats: { xp: number; currentStreak: number; longestStreak: number; lastActiveOn: string | null };
  memorizedWords: number;
  marks: { trackId: string; termId: string }[];
  notebook: { trackId: string; termId: string; status: 'LEARNING' | 'MASTERED'; touches: number; touchDay: string; misses: number }[];
  completions: { lessonId: string; levelId: string | null; score: number }[];
  cards: { trackId: string; termId: string; due: string; reps: number }[];
  storyRuns: { storyId: string; score: number }[];
}
