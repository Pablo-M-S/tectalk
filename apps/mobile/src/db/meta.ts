import { getDb } from './database';

/** Marcas simples do banco local (por exemplo, "o conteúdo todo já foi baixado"). */
export async function getMeta(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
}

export async function clearMeta(key: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM meta WHERE key = ?', [key]);
}

/** O progresso local já veio do servidor com caderno e dicionário (necessário para esses recursos funcionarem offline). */
export const PROGRESS_FULL = 'progressFull';
/** Todas as trilhas do servidor já estão no aparelho. */
export const CONTENT_COMPLETE = 'contentComplete';
