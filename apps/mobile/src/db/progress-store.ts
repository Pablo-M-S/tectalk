import type { ProgressSnapshot } from '@/sync/types';
import { getDb } from './database';
import { PROGRESS_FULL } from './meta';

/**
 * Substitui o progresso local pelo retrato mais recente do servidor, numa única transação.
 * Se entrou algo novo na fila de envio enquanto o retrato vinha, ele já está velho: não aplica.
 */
export async function applyProgress(snapshot: ProgressSnapshot, userId: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const queued = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox WHERE userId = ?', [userId]);
    if ((queued?.n ?? 0) > 0) return;
    await db.runAsync('DELETE FROM progress_stats');
    await db.runAsync('DELETE FROM progress_completions');
    await db.runAsync('DELETE FROM progress_cards');
    await db.runAsync('DELETE FROM progress_stories');
    await db.runAsync('DELETE FROM progress_marks');
    await db.runAsync('DELETE FROM progress_notebook');

    const { stats } = snapshot;
    await db.runAsync(
      'INSERT INTO progress_stats (id, xp, currentStreak, longestStreak, lastActiveOn, memorizedWords) VALUES (1, ?, ?, ?, ?, ?)',
      [stats.xp, stats.currentStreak, stats.longestStreak, stats.lastActiveOn, snapshot.memorizedWords],
    );
    for (const row of snapshot.completions) {
      await db.runAsync('INSERT INTO progress_completions (lessonId, levelId, score) VALUES (?, ?, ?)', [row.lessonId, row.levelId, row.score]);
    }
    for (const card of snapshot.cards) {
      await db.runAsync('INSERT OR REPLACE INTO progress_cards (trackId, termId, due, reps) VALUES (?, ?, ?, ?)', [
        card.trackId,
        card.termId,
        Date.parse(card.due),
        card.reps,
      ]);
    }
    for (const mark of snapshot.marks) {
      await db.runAsync('INSERT OR REPLACE INTO progress_marks (trackId, termId) VALUES (?, ?)', [mark.trackId, mark.termId]);
    }
    for (const entry of snapshot.notebook) {
      await db.runAsync(
        'INSERT OR REPLACE INTO progress_notebook (trackId, termId, status, touches, touchDay, misses) VALUES (?, ?, ?, ?, ?, ?)',
        [entry.trackId, entry.termId, entry.status, entry.touches, entry.touchDay, entry.misses],
      );
    }
    await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [PROGRESS_FULL, '1']);
    for (const run of snapshot.storyRuns) {
      await db.runAsync('INSERT OR REPLACE INTO progress_stories (storyId, score) VALUES (?, ?)', [run.storyId, run.score]);
    }
  });
}

/** Apaga o progresso do aparelho (ao sair da conta), para outra pessoa não ver os dados da anterior. */
export async function clearProgress(): Promise<void> {
  try {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM progress_stats');
      await db.runAsync('DELETE FROM progress_completions');
      await db.runAsync('DELETE FROM progress_cards');
      await db.runAsync('DELETE FROM progress_stories');
      await db.runAsync('DELETE FROM progress_marks');
      await db.runAsync('DELETE FROM progress_notebook');
      await db.runAsync('DELETE FROM meta WHERE key = ?', [PROGRESS_FULL]);
    });
  } catch {
    // O banco pode nem ter sido aberto ainda; não há o que apagar.
  }
}
