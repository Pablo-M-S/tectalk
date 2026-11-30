import { lessonGate, LEGACY_LEVELS } from '@/core/level-gate';
import { localDate, shiftDate } from '@/lib/local-date';
import type { LessonNode, LessonStatus, Stats, Story, StoryEvent, StoryLine, TrackDetail, TrackSummary } from '@/api/types';
import { getDb } from './database';
import { CONTENT_COMPLETE, getMeta } from './meta';

/**
 * Leituras do banco local, com o mesmo formato que a API devolve. Cada função devolve `null`
 * quando o aparelho ainda não tem o que precisa (conteúdo baixado e progresso sincronizado),
 * e aí o app consulta a API como antes.
 */

interface Completion {
  lessonId: string;
  levelId: string | null;
  score: number;
}

async function hasProgress(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_stats');
  return (row?.n ?? 0) > 0;
}

function groupByLesson(rows: Completion[]): Map<string, Completion[]> {
  const byLesson = new Map<string, Completion[]>();
  for (const row of rows) byLesson.set(row.lessonId, [...(byLesson.get(row.lessonId) ?? []), row]);
  return byLesson;
}

export async function listTracksLocal(): Promise<TrackSummary[] | null> {
  if (!(await hasProgress())) return null;
  // Com o download ainda em andamento a lista estaria incompleta (faltariam áreas); a API responde até terminar.
  if ((await getMeta(CONTENT_COMPLETE)) !== '1') return null;
  const db = await getDb();

  const tracks = await db.getAllAsync<Omit<TrackSummary, 'lessonCount' | 'completedCount' | 'termCount'>>(
    'SELECT id, slug, title, description, profession, sourceLanguage, targetLanguage FROM tracks ORDER BY position, slug',
  );
  if (tracks.length === 0) return null;

  const lessons = await db.getAllAsync<{ trackSlug: string; id: string; termCount: number; levelCount: number }>(
    `SELECT u.trackSlug AS trackSlug, l.id AS id,
            (SELECT COUNT(*) FROM lesson_terms lt WHERE lt.lessonId = l.id) AS termCount,
            (SELECT COUNT(*) FROM levels v WHERE v.lessonId = l.id) AS levelCount
       FROM lessons l JOIN units u ON u.id = l.unitId`,
  );
  const completions = groupByLesson(
    await db.getAllAsync<Completion>('SELECT lessonId, levelId, score FROM progress_completions'),
  );

  return tracks.map((track) => {
    const own = lessons.filter((lesson) => lesson.trackSlug === track.slug);
    const passed = own.filter((lesson) => {
      const rows = completions.get(lesson.id) ?? [];
      return lessonGate({
        levelCount: lesson.levelCount,
        completedLevels: new Set(rows.flatMap((r) => (r.levelId ? [r.levelId] : []))).size,
        legacyCompleted: rows.some((r) => r.levelId === null),
      }).passed;
    });
    return {
      ...track,
      lessonCount: own.length,
      completedCount: passed.length,
      termCount: own.reduce((sum, lesson) => sum + lesson.termCount, 0),
    };
  });
}

export async function getTrackLocal(slug: string): Promise<TrackDetail | null> {
  if (!(await hasProgress())) return null;
  const db = await getDb();

  const track = await db.getFirstAsync<{ id: string; slug: string; title: string; description: string }>(
    'SELECT id, slug, title, description FROM tracks WHERE slug = ?',
    [slug],
  );
  if (!track) return null;

  const units = await db.getAllAsync<{ id: string; slug: string; title: string }>(
    'SELECT id, slug, title FROM units WHERE trackSlug = ? ORDER BY position',
    [slug],
  );
  const lessons = await db.getAllAsync<{ id: string; unitId: string; slug: string; title: string; termCount: number }>(
    `SELECT l.id, l.unitId, l.slug, l.title,
            (SELECT COUNT(*) FROM lesson_terms lt WHERE lt.lessonId = l.id) AS termCount
       FROM lessons l JOIN units u ON u.id = l.unitId
      WHERE u.trackSlug = ? ORDER BY u.position, l.position`,
    [slug],
  );
  const levels = await db.getAllAsync<{ id: string; lessonId: string; position: number; title: string | null; termCount: number }>(
    `SELECT v.id, v.lessonId, v.position, v.title,
            (SELECT COUNT(*) FROM level_terms lt WHERE lt.levelId = v.id) AS termCount
       FROM levels v JOIN lessons l ON l.id = v.lessonId JOIN units u ON u.id = l.unitId
      WHERE u.trackSlug = ? ORDER BY v.position`,
    [slug],
  );
  const completions = groupByLesson(
    await db.getAllAsync<Completion>('SELECT lessonId, levelId, score FROM progress_completions'),
  );
  const eventRows = await db.getAllAsync<{ id: string; lessonId: string; title: string; content: string; score: number | null }>(
    `SELECT s.id AS id, s.lessonId AS lessonId, s.title AS title, s.content AS content, p.score AS score
       FROM stories s
       JOIN lessons l ON l.id = s.lessonId JOIN units u ON u.id = l.unitId
       LEFT JOIN progress_stories p ON p.storyId = s.id
      WHERE u.trackSlug = ? ORDER BY s.position`,
    [slug],
  );
  const eventsByLesson = new Map<string, StoryEvent[]>();
  for (const row of eventRows) {
    let afterLevel: unknown;
    try {
      afterLevel = (JSON.parse(row.content) as { afterLevel?: unknown }).afterLevel;
    } catch {
      afterLevel = undefined;
    }
    if (typeof afterLevel !== 'number') continue;
    const event: StoryEvent = { id: row.id, title: row.title, afterLevel, completed: row.score !== null, bestScore: row.score };
    eventsByLesson.set(row.lessonId, [...(eventsByLesson.get(row.lessonId) ?? []), event]);
  }

  let previousPassed = true;
  const nodes = new Map<string, LessonNode>();
  for (const lesson of lessons) {
    const rows = completions.get(lesson.id) ?? [];
    const legacy = rows.some((r) => r.levelId === null);
    const bestByLevel = new Map<string, number>();
    for (const row of rows) {
      if (row.levelId) bestByLevel.set(row.levelId, Math.max(bestByLevel.get(row.levelId) ?? 0, row.score));
    }
    const own = levels.filter((level) => level.lessonId === lesson.id);
    const gate = lessonGate({ levelCount: own.length, completedLevels: bestByLevel.size, legacyCompleted: legacy });
    const status: LessonStatus = gate.passed ? 'COMPLETED' : previousPassed ? 'AVAILABLE' : 'LOCKED';
    previousPassed = gate.passed;

    const levelNodes = own.map((level) => ({
      id: level.id,
      position: level.position,
      title: level.title,
      termCount: level.termCount,
      completed: (legacy && level.position <= LEGACY_LEVELS) || bestByLevel.has(level.id),
      bestScore: bestByLevel.get(level.id) ?? null,
    }));
    const scores = rows.map((r) => r.score);
    nodes.set(lesson.id, {
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      termCount: lesson.termCount,
      status,
      bestScore: scores.length > 0 ? Math.max(...scores) : null,
      levelCount: levelNodes.length,
      levelsCompleted: levelNodes.filter((l) => l.completed).length,
      requiredLevels: gate.required,
      levels: levelNodes,
      events: eventsByLesson.get(lesson.id) ?? [],
    });
  }

  return {
    id: track.id,
    slug: track.slug,
    title: track.title,
    description: track.description,
    units: units.map((unit) => ({
      id: unit.id,
      slug: unit.slug,
      title: unit.title,
      lessons: lessons.filter((lesson) => lesson.unitId === unit.id).map((lesson) => nodes.get(lesson.id) as LessonNode),
    })),
  };
}

export async function statsLocal(timeZone: string): Promise<Stats | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    xp: number;
    currentStreak: number;
    longestStreak: number;
    lastActiveOn: string | null;
    memorizedWords: number;
  }>('SELECT xp, currentStreak, longestStreak, lastActiveOn, memorizedWords FROM progress_stats WHERE id = 1');
  if (!row) return null;

  const today = localDate(new Date(), timeZone);
  const alive = row.lastActiveOn === today || row.lastActiveOn === shiftDate(today, -1);
  return {
    xp: row.xp,
    currentStreak: alive ? row.currentStreak : 0,
    longestStreak: row.longestStreak,
    practicedToday: row.lastActiveOn === today,
    memorizedWords: row.memorizedWords,
  };
}

/** Quantos cartões de revisão vencem agora na trilha, ou `null` se o aparelho ainda não sabe. */
export async function dueCountLocal(slug: string): Promise<number | null> {
  if (!(await hasProgress())) return null;
  const db = await getDb();
  const track = await db.getFirstAsync<{ id: string }>('SELECT id FROM tracks WHERE slug = ?', [slug]);
  if (!track) return null;
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_cards WHERE trackId = ? AND due <= ?', [
    track.id,
    Date.now(),
  ]);
  return row?.n ?? 0;
}

export async function storyLocal(storyId: string): Promise<{ story: Story | null } | null> {
  if (!(await hasProgress())) return null;
  const db = await getDb();
  const row = await db.getFirstAsync<{ id: string; title: string; content: string }>(
    'SELECT id, title, content FROM stories WHERE id = ?',
    [storyId],
  );
  // Sem a história no aparelho não dá para saber se ela existe no servidor: a API responde.
  if (!row) return null;

  const body = JSON.parse(row.content) as Pick<Story, 'titlePt' | 'spaced' | 'characters' | 'lines'>;
  const run = await db.getFirstAsync<{ score: number }>('SELECT score FROM progress_stories WHERE storyId = ?', [row.id]);
  const interactions = body.lines.reduce(
    (sum: number, line: StoryLine) =>
      sum + (line.type === 'question' ? 1 : line.chunks.filter((chunk) => chunk.options).length),
    0,
  );
  return {
    story: {
      id: row.id,
      title: row.title,
      titlePt: body.titlePt,
      spaced: body.spaced ?? true,
      characters: body.characters,
      lines: body.lines,
      interactions,
      completed: run !== null,
      bestScore: run?.score ?? null,
    },
  };
}
