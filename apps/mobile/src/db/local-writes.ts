import type { SQLiteDatabase } from 'expo-sqlite';
import type { CompleteResponse, ExerciseResult, NotebookState, NotebookTouchResult, ParticleState, ReviewResponse, Stats, StoryCompleteResponse, StoryLine } from '@/api/types';
import { applyTouch, countersFor, judge } from '@/core/notebook-rules';
import { storyScore, storyXp, lessonXp, uniqueResults, XP_PER_CORRECT_REVIEW } from '@/core/xp-rules';
import { localDate, shiftDate } from '@/lib/local-date';
import type { QueuedOp } from '@/sync/ops';
import { getDb } from './database';
import {
  entriesOf,
  notebookStateLocal,
  PARTICLES_TRACK,
  particlesLocal,
  progressReady,
  studiedTermIds,
  termsOfTrack,
  trackOf,
} from './feature-model';
import { statsLocal } from './read-model';

/**
 * Grava no aparelho o resultado de uma atividade e a põe na fila de envio, na mesma transação:
 * ou os dois acontecem, ou nenhum. Cada função devolve `null` quando o aparelho ainda não tem
 * o que precisa (conteúdo ou progresso), e o app segue pela API como antes.
 */

/** Erro de regra (não é falta de dado local): o app mostra a mensagem, como faria com a resposta do servidor. */
export class LocalRuleError extends Error {}

const DAY_MS = 86_400_000;
const RETRY_MS = 10 * 60_000;

async function enqueue(db: SQLiteDatabase, userId: string, op: QueuedOp): Promise<void> {
  await db.runAsync('INSERT INTO outbox (id, userId, body, createdAt) VALUES (?, ?, ?, ?)', [op.id, userId, JSON.stringify(op), Date.now()]);
}

async function hasStats(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_stats');
  return (row?.n ?? 0) > 0;
}

/** Mesma regra da ofensiva do servidor, no fuso do usuário. */
async function registerActivity(db: SQLiteDatabase, xp: number, now: Date, timeZone: string): Promise<void> {
  const row = await db.getFirstAsync<{ currentStreak: number; longestStreak: number; lastActiveOn: string | null }>(
    'SELECT currentStreak, longestStreak, lastActiveOn FROM progress_stats WHERE id = 1',
  );
  if (!row) return;
  const today = localDate(now, timeZone);

  let streak = row.currentStreak;
  if (row.lastActiveOn !== today) streak = row.lastActiveOn === shiftDate(today, -1) ? streak + 1 : 1;
  await db.runAsync(
    'UPDATE progress_stats SET xp = xp + ?, currentStreak = ?, longestStreak = ?, lastActiveOn = ? WHERE id = 1',
    [xp, streak, Math.max(row.longestStreak, streak), today],
  );
}

/**
 * Cartão provisório até o servidor devolver o agendamento FSRS de verdade:
 * acertou, volta amanhã; errou, volta em dez minutos.
 */
async function touchCards(db: SQLiteDatabase, trackId: string, results: ExerciseResult[], now: Date): Promise<void> {
  for (const { termId, correct } of results) {
    await db.runAsync(
      `INSERT INTO progress_cards (trackId, termId, due, reps) VALUES (?, ?, ?, 1)
       ON CONFLICT(trackId, termId) DO UPDATE SET due = excluded.due, reps = reps + 1`,
      [trackId, termId, now.getTime() + (correct ? DAY_MS : RETRY_MS)],
    );
  }
}

async function currentStats(timeZone: string): Promise<Stats> {
  const stats = await statsLocal(timeZone);
  if (!stats) throw new Error('Progresso local indisponível');
  return stats;
}

export async function completeLevelLocal(
  userId: string,
  op: QueuedOp & { kind: 'level' },
  timeZone: string,
): Promise<CompleteResponse | null> {
  const db = await getDb();
  if (!(await hasStats(db))) return null;

  const level = await db.getFirstAsync<{ lessonId: string; trackId: string }>(
    `SELECT v.lessonId AS lessonId, t.id AS trackId
       FROM levels v JOIN lessons l ON l.id = v.lessonId JOIN units u ON u.id = l.unitId JOIN tracks t ON t.slug = u.trackSlug
      WHERE v.id = ?`,
    [op.levelId],
  );
  if (!level) return null;

  const allowed = new Set(
    (await db.getAllAsync<{ termId: string }>('SELECT termId FROM level_terms WHERE levelId = ?', [op.levelId])).map((r) => r.termId),
  );
  const results = uniqueResults(op.results.filter((r) => allowed.has(r.termId)));
  if (results.length === 0) throw new LocalRuleError('Nenhum resultado válido para este nível');

  const correct = results.filter((r) => r.correct).length;
  const score = correct / results.length;
  const previous = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_completions WHERE levelId = ?', [op.levelId]);
  const xpEarned = lessonXp(correct, score, previous?.n ?? 0);
  const now = new Date(op.at);

  await db.withTransactionAsync(async () => {
    await touchCards(db, level.trackId, results, now);
    await db.runAsync('INSERT INTO progress_completions (lessonId, levelId, score) VALUES (?, ?, ?)', [level.lessonId, op.levelId, score]);
    await registerActivity(db, xpEarned, now, timeZone);
    await enqueue(db, userId, op);
  });
  return { score, correct, total: results.length, xpEarned, stats: await currentStats(timeZone) };
}

export async function submitReviewLocal(
  userId: string,
  op: QueuedOp & { kind: 'review' },
  timeZone: string,
): Promise<ReviewResponse | null> {
  const db = await getDb();
  if (!(await hasStats(db))) return null;

  const track = await db.getFirstAsync<{ id: string; profession: string }>('SELECT id, profession FROM tracks WHERE slug = ?', [op.slug]);
  if (!track) return null;

  const known = new Set(
    (await db.getAllAsync<{ id: string }>('SELECT id FROM terms WHERE domain = ?', [track.profession])).map((r) => r.id),
  );
  const results = uniqueResults(op.results.filter((r) => known.has(r.termId)));
  if (results.length === 0) throw new LocalRuleError('Nenhum resultado válido para esta trilha');

  const correct = results.filter((r) => r.correct).length;
  const xpEarned = correct * XP_PER_CORRECT_REVIEW;
  const now = new Date(op.at);

  await db.withTransactionAsync(async () => {
    await touchCards(db, track.id, results, now);
    await registerActivity(db, xpEarned, now, timeZone);
    await enqueue(db, userId, op);
  });
  return { correct, total: results.length, xpEarned, stats: await currentStats(timeZone) };
}

function interactions(lines: StoryLine[]): number {
  return lines.reduce((sum, line) => sum + (line.type === 'question' ? 1 : line.chunks.filter((chunk) => chunk.options).length), 0);
}

export async function completeStoryLocal(
  userId: string,
  op: QueuedOp & { kind: 'story' },
  timeZone: string,
): Promise<StoryCompleteResponse | null> {
  const db = await getDb();
  if (!(await hasStats(db))) return null;

  const story = await db.getFirstAsync<{ content: string }>('SELECT content FROM stories WHERE id = ?', [op.storyId]);
  if (!story) return null;

  const total = interactions((JSON.parse(story.content) as { lines: StoryLine[] }).lines);
  const correct = Math.min(op.correct, total);
  const score = storyScore(correct, total);
  const previous = await db.getFirstAsync<{ score: number }>('SELECT score FROM progress_stories WHERE storyId = ?', [op.storyId]);
  const xpEarned = storyXp(correct, total, previous ? 1 : 0);
  const now = new Date(op.at);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO progress_stories (storyId, score) VALUES (?, ?)
       ON CONFLICT(storyId) DO UPDATE SET score = MAX(score, excluded.score)`,
      [op.storyId, score],
    );
    await registerActivity(db, xpEarned, now, timeZone);
    await enqueue(db, userId, op);
  });
  return { score, correct, total, xpEarned, stats: await currentStats(timeZone) };
}

/** Recalcula, a partir das marcas, o número de palavras memorizadas que as estatísticas mostram. */
async function syncMemorized(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('UPDATE progress_stats SET memorizedWords = (SELECT COUNT(*) FROM progress_marks) WHERE id = 1');
}

export async function touchNotebookLocal(
  userId: string,
  op: QueuedOp & { kind: 'notebook_touch' },
  timeZone: string,
): Promise<NotebookTouchResult | null> {
  const db = await getDb();
  if (!(await progressReady()) || !(await hasStats(db))) return null;
  const track = await trackOf(db, op.slug);
  if (!track) return null;
  // Garante que o lote do dia exista (o servidor também o abre ao ler).
  if (!(await notebookStateLocal(op.slug, timeZone, new Date(op.at)))) return null;

  const term = (await termsOfTrack(db, track)).find((t) => t.termId === op.termId);
  const entry = (await entriesOf(db, track.id)).find((e) => e.termId === op.termId);
  if (!term || !entry) throw new LocalRuleError('Este termo não está no seu caderno');

  const today = localDate(new Date(op.at), timeZone);
  const judged = judge(op.answer, [term.text, term.reading, term.romanization]);
  const outcome = applyTouch(countersFor(entry, today), judged.correct);

  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE progress_notebook SET touches = ?, touchDay = ?, misses = ? WHERE trackId = ? AND termId = ?', [
      outcome.touches,
      today,
      outcome.misses,
      track.id,
      op.termId,
    ]);
    await enqueue(db, userId, op);
  });
  return {
    correct: judged.correct,
    accentsOff: judged.accentsOff,
    expected: term.text,
    reading: term.reading,
    touches: outcome.touches,
    relearn: outcome.relearn,
    dayDone: outcome.dayDone,
  };
}

export async function masterNotebookLocal(
  userId: string,
  op: QueuedOp & { kind: 'notebook_master' },
  timeZone: string,
): Promise<NotebookState | null> {
  const db = await getDb();
  if (!(await progressReady()) || !(await hasStats(db))) return null;
  const track = await trackOf(db, op.slug);
  if (!track) return null;
  if (!(await notebookStateLocal(op.slug, timeZone, new Date(op.at)))) return null;

  const entry = (await entriesOf(db, track.id)).find((e) => e.termId === op.termId);
  if (!entry) throw new LocalRuleError('Este termo não está no seu caderno');

  await db.withTransactionAsync(async () => {
    if (entry.status !== 'MASTERED') {
      await db.runAsync("UPDATE progress_notebook SET status = 'MASTERED' WHERE trackId = ? AND termId = ?", [track.id, op.termId]);
      await touchCards(db, track.id, [{ termId: op.termId, correct: true }], new Date(op.at));
      await db.runAsync('INSERT OR IGNORE INTO progress_marks (trackId, termId) VALUES (?, ?)', [track.id, op.termId]);
      await syncMemorized(db);
    }
    await enqueue(db, userId, op);
  });
  return notebookStateLocal(op.slug, timeZone, new Date(op.at));
}

export async function markWordLocal(
  userId: string,
  op: QueuedOp & { kind: 'mark' },
): Promise<{ termId: string; memorized: boolean; total: number } | null> {
  const db = await getDb();
  if (!(await progressReady()) || !(await hasStats(db))) return null;
  const track = await trackOf(db, op.slug);
  if (!track) return null;

  if (op.memorized && !(await studiedTermIds(db, track.id)).has(op.termId)) {
    throw new LocalRuleError('Esta palavra ainda não foi estudada');
  }
  await db.withTransactionAsync(async () => {
    if (op.memorized) {
      await db.runAsync('INSERT OR IGNORE INTO progress_marks (trackId, termId) VALUES (?, ?)', [track.id, op.termId]);
    } else {
      await db.runAsync('DELETE FROM progress_marks WHERE trackId = ? AND termId = ?', [track.id, op.termId]);
    }
    await syncMemorized(db);
    await enqueue(db, userId, op);
  });
  const total = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM progress_marks');
  return { termId: op.termId, memorized: op.memorized, total: total?.n ?? 0 };
}

export async function memorizeParticleLocal(
  userId: string,
  op: QueuedOp & { kind: 'particle_memorize' },
): Promise<ParticleState | null> {
  const db = await getDb();
  if (!(await hasStats(db))) return null;
  const track = await trackOf(db, PARTICLES_TRACK);
  const state = track ? await particlesLocal() : null;
  if (!track || !state) return null;
  if (state.currentId !== op.termId) throw new LocalRuleError('Memorize as partículas na ordem em que são liberadas');

  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR IGNORE INTO progress_marks (trackId, termId) VALUES (?, ?)', [track.id, op.termId]);
    await syncMemorized(db);
    await enqueue(db, userId, op);
  });
  return particlesLocal();
}

export async function practiceParticlesLocal(
  userId: string,
  op: QueuedOp & { kind: 'particle_practice' },
  timeZone: string,
): Promise<{ correct: number; total: number; xpEarned: number; stats: Stats } | null> {
  const db = await getDb();
  if (!(await hasStats(db))) return null;
  const state = await particlesLocal();
  if (!state) return null;
  if (op.total > state.items.length) throw new LocalRuleError('Total maior que as partículas liberadas');

  const xpEarned = op.correct * XP_PER_CORRECT_REVIEW;
  await db.withTransactionAsync(async () => {
    await registerActivity(db, xpEarned, new Date(op.at), timeZone);
    await enqueue(db, userId, op);
  });
  return { correct: op.correct, total: op.total, xpEarned, stats: await currentStats(timeZone) };
}
