import type { QueuedOp } from '@/sync/ops';
import { getDb } from './database';

interface Row {
  seq: number;
  body: string;
}

/** Operações do usuário que ainda não chegaram ao servidor, da mais antiga para a mais nova. */
export async function pendingOps(userId: string, limit: number): Promise<QueuedOp[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT seq, body FROM outbox WHERE userId = ? ORDER BY seq LIMIT ?', [userId, limit]);
  return rows.map((row) => JSON.parse(row.body) as QueuedOp);
}

export async function pendingCount(userId: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox WHERE userId = ?', [userId]);
  return row?.n ?? 0;
}

export async function removeOps(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const id of ids) await db.runAsync('DELETE FROM outbox WHERE id = ?', [id]);
  });
}
