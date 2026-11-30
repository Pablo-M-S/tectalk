import type { ProgressSnapshot } from '@/sync/types';
import { getDb } from './database';

/** Substitui o progresso local pelo retrato mais recente do servidor, numa única transação. */
export async function applyProgress(snapshot: ProgressSnapshot): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM progress_stats');
    await db.runAsync('DELETE FROM progress_completions');
    await db.runAsync('DELETE FROM progress_cards');
    await db.runAsync('DELETE FROM progress_stories');

    const { stats } = snapshot;
    await db.runAsync(
      'INSERT INTO progress_stats (id, xp, currentStreak, longestStreak, lastActiveOn, memorizedWords) VALUES (1, ?, ?, ?, ?, ?)',
      [stats.xp, stats.currentStreak, stats.longestStreak, stats.lastActiveOn, snapshot.memorizedWords],
    );
    for (const row of snapshot.completions) {
      await db.runAsync('INSERT INTO progress_completions (lessonId, levelId, score) VALUES (?, ?, ?)', [row.lessonId, row.levelId, row.score]);
    }
    for (const card of snapshot.cards) {
      await db.runAsync('INSERT OR REPLACE INTO progress_cards (trackId, termId, due) VALUES (?, ?, ?)', [
        card.trackId,
        card.termId,
        Date.parse(card.due),
      ]);
    }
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
    });
  } catch {
    // O banco pode nem ter sido aberto ainda; não há o que apagar.
  }
}
