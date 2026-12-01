import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './schema';

let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('tectalk.db');
  await db.execAsync('PRAGMA journal_mode = WAL;').catch(() => {});
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
  return db;
}

/** Banco local, aberto uma única vez e já migrado para a versão atual. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  opening ??= open().catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}
