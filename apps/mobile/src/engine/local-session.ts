import type { DueResponse, Exercise, LessonSession, PracticeSession } from '@/api/types';
import { useAuth } from '@/auth/store';
import { LEGACY_LEVELS } from '@/core/level-gate';
import { getDb } from '@/db/database';
import { currentBasicAccuracy } from '@/lib/basic-stats';
import { technicalShare, type Level } from './basic-english';
import { ExerciseFactory, type LocaleView, type TermView } from './exercise.factory';

/**
 * Monta as sessões de exercício a partir do banco do aparelho, com o mesmo motor do servidor.
 * Cada função devolve `null` quando falta conteúdo ou progresso local, e o app usa a API.
 */

interface TrackRow {
  id: string;
  slug: string;
  profession: string;
  sourceLanguage: string;
  targetLanguage: string;
  version: number;
}

const factory = new ExerciseFactory();
const cache = new Map<string, { version: number; views: TermView[] }>();

/** Descarta os termos em memória; chamado quando o conteúdo do aparelho muda. */
export function invalidateViews(): void {
  cache.clear();
}

function list(value: string): string[] {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

interface LocaleRow {
  termId: string;
  language: string;
  text: string;
  definition: string;
  informalForms: string;
  ipa: string | null;
  romanization: string | null;
  usageNote: string | null;
  collocations: string;
}

const localeView = (row: LocaleRow): LocaleView => ({
  text: row.text,
  definition: row.definition,
  informalForms: list(row.informalForms),
  ipa: row.ipa,
  romanization: row.romanization,
  usageNote: row.usageNote,
  collocations: list(row.collocations),
  audioUrl: null,
  audioReady: false,
});

async function trackBySlug(slug: string): Promise<TrackRow | null> {
  const db = await getDb();
  return db.getFirstAsync<TrackRow>('SELECT id, slug, profession, sourceLanguage, targetLanguage, version FROM tracks WHERE slug = ?', [slug]);
}

async function loadViews(track: TrackRow): Promise<TermView[]> {
  const hit = cache.get(track.slug);
  if (hit && hit.version === track.version) return hit.views;

  const db = await getDb();
  const inDomain = 'SELECT id FROM terms WHERE domain = ?';
  const locales = await db.getAllAsync<LocaleRow>(
    `SELECT termId, language, text, definition, informalForms, ipa, romanization, usageNote, collocations
       FROM term_locales WHERE language IN (?, ?) AND termId IN (${inDomain})`,
    [track.sourceLanguage, track.targetLanguage, track.profession],
  );
  const examples = await db.getAllAsync<{ termId: string; sentence: string; answer: string }>(
    `SELECT termId, sentence, answer FROM examples WHERE language = ? AND termId IN (${inDomain})`,
    [track.targetLanguage, track.profession],
  );
  const parts = await db.getAllAsync<{ termId: string; segment: string; meanings: string }>(
    `SELECT tm.termId AS termId, tm.segment AS segment, m.meanings AS meanings
       FROM term_morphemes tm JOIN morphemes m ON m.id = tm.morphemeId
      WHERE tm.language = ? AND tm.termId IN (${inDomain}) ORDER BY tm.termId, tm.position`,
    [track.targetLanguage, track.profession],
  );

  const byTerm = new Map<string, { source?: LocaleRow; target?: LocaleRow }>();
  for (const row of locales) {
    const entry = byTerm.get(row.termId) ?? {};
    if (row.language === track.sourceLanguage) entry.source = row;
    if (row.language === track.targetLanguage) entry.target = row;
    byTerm.set(row.termId, entry);
  }
  const examplesOf = new Map<string, { sentence: string; answer: string }[]>();
  for (const e of examples) examplesOf.set(e.termId, [...(examplesOf.get(e.termId) ?? []), { sentence: e.sentence, answer: e.answer }]);

  const meaningKey = track.sourceLanguage.toLowerCase();
  const partsOf = new Map<string, { segment: string; meaning: string }[]>();
  for (const p of parts) {
    let meanings: Record<string, string> = {};
    try {
      meanings = JSON.parse(p.meanings) as Record<string, string>;
    } catch {
      // morfema sem significados legíveis: segue sem eles
    }
    partsOf.set(p.termId, [...(partsOf.get(p.termId) ?? []), { segment: p.segment, meaning: meanings[meaningKey] ?? '' }]);
  }

  const views: TermView[] = [];
  for (const [id, { source, target }] of byTerm) {
    if (!source || !target) continue;
    views.push({
      id,
      source: localeView(source),
      target: localeView(target),
      examples: examplesOf.get(id) ?? [],
      parts: partsOf.get(id) ?? [],
    });
  }
  cache.set(track.slug, { version: track.version, views });
  return views;
}

const userLevel = (): Level | null => (useAuth.getState().user?.level as Level | null | undefined) ?? null;

/** Só o inglês leva inglês básico junto; nos outros idiomas a sessão é só de termos técnicos. */
const sessionShare = (track: TrackRow): number =>
  track.targetLanguage === 'EN' ? technicalShare(userLevel(), currentBasicAccuracy()) : 1;

async function hasProgress(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_stats');
  return (row?.n ?? 0) > 0;
}

const asExercises = (list: unknown): Exercise[] => list as Exercise[];

/** Sessão de um nível: só os 3 a 4 termos dele, com o restante da trilha como alternativas. */
export async function levelSessionLocal(levelId: string): Promise<LessonSession | null> {
  const db = await getDb();
  const level = await db.getFirstAsync<{ title: string | null; lessonTitle: string; trackSlug: string }>(
    `SELECT v.title AS title, l.title AS lessonTitle, u.trackSlug AS trackSlug
       FROM levels v JOIN lessons l ON l.id = v.lessonId JOIN units u ON u.id = l.unitId WHERE v.id = ?`,
    [levelId],
  );
  if (!level) return null;
  const track = await trackBySlug(level.trackSlug);
  if (!track) return null;

  const ids = new Set((await db.getAllAsync<{ termId: string }>('SELECT termId FROM level_terms WHERE levelId = ?', [levelId])).map((r) => r.termId));
  const pool = await loadViews(track);
  const terms = pool.filter((view) => ids.has(view.id));
  if (terms.length === 0) return null;

  return {
    lesson: { id: levelId, title: level.title ?? level.lessonTitle },
    exercises: asExercises(
      factory.buildLessonSession({
        terms,
        pool,
        audioEnabled: false,
        technicalShare: sessionShare(track),
        level: userLevel(),
        language: track.targetLanguage,
      }),
    ),
  };
}

/** Prática livre: só termos de níveis que o usuário já concluiu. */
export async function practiceSessionLocal(slug: string): Promise<PracticeSession | null> {
  if (!(await hasProgress())) return null;
  const track = await trackBySlug(slug);
  if (!track) return null;

  const db = await getDb();
  const studied = await db.getAllAsync<{ termId: string }>(
    `SELECT DISTINCT lt.termId AS termId
       FROM level_terms lt
       JOIN levels v ON v.id = lt.levelId
       JOIN lessons l ON l.id = v.lessonId
       JOIN units u ON u.id = l.unitId
      WHERE u.trackSlug = ?
        AND (v.id IN (SELECT levelId FROM progress_completions WHERE levelId IS NOT NULL)
             OR (v.position <= ? AND v.lessonId IN (SELECT lessonId FROM progress_completions WHERE levelId IS NULL)))`,
    [slug, LEGACY_LEVELS],
  );
  if (studied.length === 0) return { studiedCount: 0, exercises: [] };

  const ids = new Set(studied.map((r) => r.termId));
  const pool = await loadViews(track);
  const terms = pool.filter((view) => ids.has(view.id));
  if (terms.length === 0) return null;

  return {
    studiedCount: terms.length,
    exercises: asExercises(
      factory.buildPracticeSession({
        terms,
        pool,
        audioEnabled: false,
        technicalShare: sessionShare(track),
        level: userLevel(),
        language: track.targetLanguage,
      }),
    ),
  };
}

/** Revisão: reconhecimento para cartões recentes, digitação para os consolidados. */
export async function reviewSessionLocal(slug: string, limit = 15): Promise<DueResponse | null> {
  if (!(await hasProgress())) return null;
  const track = await trackBySlug(slug);
  if (!track) return null;

  const db = await getDb();
  const now = Date.now();
  const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_cards WHERE trackId = ? AND due <= ?', [track.id, now]);
  const cards = await db.getAllAsync<{ termId: string; reps: number }>(
    'SELECT termId, reps FROM progress_cards WHERE trackId = ? AND due <= ? ORDER BY due LIMIT ?',
    [track.id, now, limit],
  );
  if (cards.length === 0) return { dueCount: 0, exercises: [] };

  const pool = await loadViews(track);
  const byId = new Map(pool.map((view) => [view.id, view]));
  const exercises: unknown[] = [];
  for (const card of cards) {
    const term = byId.get(card.termId);
    if (!term) continue;
    exercises.push(card.reps >= 3 ? factory.typeTerm(term) : (factory.multipleChoice(term, pool) ?? factory.typeTerm(term)));
  }
  return { dueCount: count?.n ?? cards.length, exercises: asExercises(exercises) };
}
