export type Language = 'PT' | 'EN' | 'ES' | 'FR' | 'ZH' | 'JA' | 'DE';

export type ProficiencyLevel = 'BEGINNER' | 'BASIC' | 'INTERMEDIATE' | 'ADVANCED';

export interface User {
  id: string;
  email: string;
  displayName: string;
  interfaceLanguage: Language;
  timezone: string;
  profession: string | null;
  targetLanguage: Language;
  level: ProficiencyLevel | null;
  dailyGoalMinutes: number | null;
  remindersEnabled: boolean;
  onboardedAt: string | null;
}

export interface ProfileUpdate {
  displayName?: string;
  profession?: string | null;
  targetLanguage?: Language;
  level?: ProficiencyLevel;
  dailyGoalMinutes?: number;
  remindersEnabled?: boolean;
  completeOnboarding?: boolean;
}

export interface Session {
  accessToken: string;
  user: User;
}

export interface TrackSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  profession: string;
  sourceLanguage: Language;
  targetLanguage: Language;
  lessonCount: number;
  completedCount: number;
  termCount: number;
}

export type LessonStatus = 'LOCKED' | 'AVAILABLE' | 'COMPLETED';

export interface LevelNode {
  id: string;
  position: number;
  title: string | null;
  termCount: number;
  completed: boolean;
  bestScore: number | null;
}

export interface StoryEvent {
  id: string;
  title: string;
  /** Posição do nível depois do qual a história aparece. */
  afterLevel: number;
  completed: boolean;
  bestScore: number | null;
}

export interface LessonNode {
  id: string;
  slug: string;
  title: string;
  termCount: number;
  status: LessonStatus;
  bestScore: number | null;
  levelCount: number;
  levelsCompleted: number;
  /** Níveis a concluir para liberar a próxima lição. */
  requiredLevels: number;
  levels: LevelNode[];
  /** Histórias que aparecem entre os níveis; cada uma abre quando o nível anterior é concluído. */
  events?: StoryEvent[];
}

export interface UnitNode {
  id: string;
  slug: string;
  title: string;
  lessons: LessonNode[];
}

export interface TrackDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  units: UnitNode[];
}

export interface Stats {
  xp: number;
  currentStreak: number;
  longestStreak: number;
  practicedToday?: boolean;
  /** Palavras marcadas como memorizadas no Meu dicionário. */
  memorizedWords?: number;
}

export interface Option {
  id: string;
  text: string;
}

export interface Translation {
  language: Language;
  text: string;
  reading: string | null;
}

export interface Reveal {
  text: string;
  definition: string;
  ipa: string | null;
  romanization?: string | null;
  translation?: string;
  informalForms: string[];
  usageNote: string | null;
  collocations: string[];
  example: string | null;
  translations?: Translation[];
}

interface Base {
  id: string;
  termIds: string[];
  reveal?: Reveal;
}

export interface MultipleChoiceExercise extends Base {
  type: 'MULTIPLE_CHOICE';
  prompt: string;
  options: Option[];
  correctOptionId: string;
  direction?: 'FORWARD' | 'REVERSE';
  alphabet?: boolean;
  /** Palavra de inglês básico; não gera resultado de progresso do termo técnico. */
  basic?: boolean;
}

export interface MatchPairsExercise extends Base {
  type: 'MATCH_PAIRS';
  left: Option[];
  right: Option[];
}

export interface TypeTermExercise extends Base {
  type: 'TYPE_TERM';
  prompt: string;
  informalHint?: string;
  acceptedAnswers: string[];
}

export interface FillBlankExercise extends Base {
  type: 'FILL_BLANK';
  sentence: string;
  options: Option[];
  correctOptionId: string;
  /** Inglês básico em frase com termo técnico; não gera resultado de progresso do termo. */
  basic?: boolean;
  /** Termo técnico a destacar na frase. */
  highlight?: string;
}

export interface BuildFromRootsExercise extends Base {
  type: 'BUILD_FROM_ROOTS';
  prompt: string;
  tiles: string[];
  solution: string[];
  breakdown: { segment: string; meaning: string }[];
}

export interface RegisterChoiceExercise extends Base {
  type: 'REGISTER_CHOICE';
  prompt: string;
  options: Option[];
  correctOptionId: string;
}

export interface OrderSentenceExercise extends Base {
  type: 'ORDER_SENTENCE';
  prompt: string;
  tiles: string[];
  solution: string[];
}

export interface SyllableBuildExercise extends Base {
  type: 'SYLLABLE_BUILD';
  words: {
    id: string;
    text: string;
    syllables: string[];
    tiles: string[];
    translation: string;
    reading: string | null;
  }[];
}

export interface FillBlanksExercise extends Base {
  type: 'FILL_BLANKS';
  sentences: { id: string; before: string; after: string }[];
  tiles: Option[];
}

export interface ListenAndTypeExercise extends Base {
  type: 'LISTEN_AND_TYPE';
  audioUrl: string;
  acceptedAnswers: string[];
}

export type Exercise =
  | MultipleChoiceExercise
  | MatchPairsExercise
  | TypeTermExercise
  | FillBlankExercise
  | BuildFromRootsExercise
  | RegisterChoiceExercise
  | OrderSentenceExercise
  | SyllableBuildExercise
  | FillBlanksExercise
  | ListenAndTypeExercise;

export interface LessonSession {
  lesson: { id: string; title: string };
  exercises: Exercise[];
}

export interface PracticeSession {
  studiedCount: number;
  exercises: Exercise[];
}

export interface DueResponse {
  dueCount: number;
  exercises: Exercise[];
}

export interface ExerciseResult {
  termId: string;
  correct: boolean;
}

export interface CompleteResponse {
  score: number;
  correct: number;
  total: number;
  xpEarned: number;
  stats: Stats;
}

export interface ReviewResponse {
  correct: number;
  total: number;
  xpEarned: number;
  stats: Stats;
}

export interface NotebookItem {
  termId: string;
  prompt: string;
  hint: string;
  touches: number;
  mode: 'copy' | 'recall';
  /** Só vem preenchido na hora de olhar e copiar. */
  show: { text: string; reading: string | null; romanization: string | null } | null;
}

export interface NotebookState {
  trackSlug: string;
  targetLanguage: Language;
  touchesPerDay: number;
  batch: NotebookItem[];
  masteredCount: number;
  totalTerms: number;
  finished: boolean;
}

export interface DictionaryEntry {
  termId: string;
  text: string;
  reading: string | null;
  romanization: string | null;
  meaning: string;
  definition: string;
  memorized: boolean;
}

export interface DictionaryState {
  trackSlug: string;
  targetLanguage: Language;
  entries: DictionaryEntry[];
  memorizedCount: number;
}

export interface ParticleExample {
  sentence: string;
  reading: string | null;
  translation: string | null;
}

export interface ParticleItem {
  termId: string;
  order: number;
  text: string;
  romanization: string | null;
  role: string;
  explanation: string;
  usageNote: string | null;
  collocations: string[];
  examples: ParticleExample[];
  memorized: boolean;
}

export interface ParticleState {
  total: number;
  memorizedCount: number;
  currentId: string | null;
  lockedCount: number;
  items: ParticleItem[];
}

export interface NotebookTouchResult {
  correct: boolean;
  accentsOff: boolean;
  expected: string;
  reading: string | null;
  touches: number;
  relearn: boolean;
  dayDone: boolean;
}

export type VoiceGender = 'male' | 'female';

export interface StoryCharacter {
  id: string;
  name: string;
  emoji: string;
  gender: VoiceGender;
  color: string;
}

export interface StoryChunk {
  t: string;
  /** Tradução ao tocar o trecho. */
  pt?: string;
  /** Presente quando o trecho é uma lacuna: `t` é a resposta certa. */
  options?: string[];
}

export type StoryLine =
  | { type: 'narration'; chunks: StoryChunk[]; pt: string }
  | { type: 'say'; speaker: string; chunks: StoryChunk[]; pt: string }
  | { type: 'question'; prompt: string; promptPt: string; options: string[]; correct: number };

export interface Story {
  id: string;
  title: string;
  titlePt: string;
  spaced: boolean;
  characters: StoryCharacter[];
  lines: StoryLine[];
  interactions: number;
  completed: boolean;
  bestScore: number | null;
}

export interface StoryResponse {
  story: Story | null;
}

export type StoryCompleteResponse = CompleteResponse;
