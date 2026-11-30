import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  DictionaryEntry,
  DictionaryState,
  Language,
  NotebookItem,
  NotebookState,
  ParticleItem,
  ParticleState,
} from '@/api/types';
import { sortEntries } from '@/core/dictionary-rules';
import { BATCH_SIZE, countersFor, modeFor, TOUCHES_PER_DAY } from '@/core/notebook-rules';
import { currentId, unlockedCount } from '@/core/particles-rules';
import { localDate } from '@/lib/local-date';
import { getDb } from './database';
import { getMeta, PROGRESS_FULL } from './meta';

/**
 * Caderno, dicionário e partículas lidos do banco do aparelho, com a mesma forma e as mesmas
 * regras da API. Devolvem `null` enquanto o aparelho não tem o conteúdo ou o progresso completo.
 */

export const PARTICLES_TRACK = 'particulas-pt-ja';

const COLLATION: Record<string, string> = { EN: 'en', PT: 'pt', ES: 'es', DE: 'de', JA: 'ja', ZH: 'zh' };

export interface TrackRow {
  id: string;
  slug: string;
  sourceLanguage: Language;
  targetLanguage: Language;
}

export interface FeatureTerm {
  termId: string;
  prompt: string;
  hint: string;
  text: string;
  reading: string | null;
  romanization: string | null;
}

interface LocaleRow {
  termId: string;
  language: string;
  text: string;
  definition: string;
  ipa: string | null;
  romanization: string | null;
}

interface EntryRow {
  termId: string;
  status: 'LEARNING' | 'MASTERED';
  touches: number;
  touchDay: string;
  misses: number;
}

export async function progressReady(): Promise<boolean> {
  return (await getMeta(PROGRESS_FULL)) === '1';
}

export async function trackOf(db: SQLiteDatabase, slug: string): Promise<TrackRow | null> {
  return db.getFirstAsync<TrackRow>('SELECT id, slug, sourceLanguage, targetLanguage FROM tracks WHERE slug = ?', [slug]);
}

const IN_TRACK = `SELECT lt.termId FROM lesson_terms lt JOIN lessons l ON l.id = lt.lessonId JOIN units u ON u.id = l.unitId WHERE u.trackSlug = ?`;

/** Termos da trilha na ordem das lições, sem repetir, só os que têm os dois idiomas. */
export async function termsOfTrack(db: SQLiteDatabase, track: TrackRow): Promise<FeatureTerm[]> {
  const order = await db.getAllAsync<{ termId: string }>(
    `SELECT lt.termId AS termId
       FROM lesson_terms lt JOIN lessons l ON l.id = lt.lessonId JOIN units u ON u.id = l.unitId
      WHERE u.trackSlug = ? ORDER BY u.position, l.position, lt.position`,
    [track.slug],
  );
  const locales = await db.getAllAsync<LocaleRow>(
    `SELECT termId, language, text, definition, ipa, romanization FROM term_locales
      WHERE language IN (?, ?) AND termId IN (${IN_TRACK})`,
    [track.sourceLanguage, track.targetLanguage, track.slug],
  );
  const byTerm = new Map<string, { source?: LocaleRow; target?: LocaleRow }>();
  for (const row of locales) {
    const entry = byTerm.get(row.termId) ?? {};
    if (row.language === track.sourceLanguage) entry.source = row;
    if (row.language === track.targetLanguage) entry.target = row;
    byTerm.set(row.termId, entry);
  }

  const seen = new Set<string>();
  const terms: FeatureTerm[] = [];
  for (const { termId } of order) {
    const pair = byTerm.get(termId);
    if (seen.has(termId) || !pair?.source || !pair.target) continue;
    seen.add(termId);
    terms.push({
      termId,
      prompt: pair.source.text,
      hint: pair.source.definition,
      text: pair.target.text,
      reading: pair.target.ipa,
      romanization: pair.target.romanization,
    });
  }
  return terms;
}

export async function entriesOf(db: SQLiteDatabase, trackId: string): Promise<EntryRow[]> {
  return db.getAllAsync<EntryRow>(
    'SELECT termId, status, touches, touchDay, misses FROM progress_notebook WHERE trackId = ? ORDER BY rowid',
    [trackId],
  );
}

/** Abre o próximo lote quando todos os termos do atual já foram dominados, como o servidor faz ao ler. */
async function ensureBatch(db: SQLiteDatabase, track: TrackRow, terms: FeatureTerm[], entries: EntryRow[]): Promise<EntryRow[]> {
  if (entries.some((e) => e.status === 'LEARNING')) return entries;
  const used = new Set(entries.map((e) => e.termId));
  const next = terms.filter((t) => !used.has(t.termId)).slice(0, BATCH_SIZE);
  if (next.length === 0) return entries;
  for (const term of next) {
    await db.runAsync(
      "INSERT OR IGNORE INTO progress_notebook (trackId, termId, status, touches, touchDay, misses) VALUES (?, ?, 'LEARNING', 0, '', 0)",
      [track.id, term.termId],
    );
  }
  return entriesOf(db, track.id);
}

export async function notebookStateLocal(slug: string, timeZone: string, now = new Date()): Promise<NotebookState | null> {
  if (!(await progressReady())) return null;
  const db = await getDb();
  const track = await trackOf(db, slug);
  if (!track) return null;
  const terms = await termsOfTrack(db, track);
  if (terms.length === 0) return null;

  const today = localDate(now, timeZone);
  const byId = new Map(terms.map((t) => [t.termId, t]));
  const entries = await ensureBatch(db, track, terms, await entriesOf(db, track.id));

  const batch: NotebookItem[] = entries
    .filter((e) => e.status === 'LEARNING' && byId.has(e.termId))
    .map((entry) => {
      const term = byId.get(entry.termId) as FeatureTerm;
      const counters = countersFor(entry, today);
      const mode = modeFor(counters);
      return {
        termId: entry.termId,
        prompt: term.prompt,
        hint: term.hint,
        touches: counters.touches,
        mode,
        show: mode === 'copy' ? { text: term.text, reading: term.reading, romanization: term.romanization } : null,
      };
    });

  return {
    trackSlug: track.slug,
    targetLanguage: track.targetLanguage,
    touchesPerDay: TOUCHES_PER_DAY,
    batch,
    masteredCount: entries.filter((e) => e.status === 'MASTERED').length,
    totalTerms: terms.length,
    finished: batch.length === 0,
  };
}

/** Termos já vistos na trilha: com cartão de revisão ou no caderno. */
export async function studiedTermIds(db: SQLiteDatabase, trackId: string): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ termId: string }>(
    'SELECT termId FROM progress_cards WHERE trackId = ? UNION SELECT termId FROM progress_notebook WHERE trackId = ?',
    [trackId, trackId],
  );
  return new Set(rows.map((r) => r.termId));
}

export async function dictionaryLocal(slug: string): Promise<DictionaryState | null> {
  if (!(await progressReady())) return null;
  const db = await getDb();
  const track = await trackOf(db, slug);
  if (!track) return null;

  const locales = await db.getAllAsync<LocaleRow>(
    `SELECT termId, language, text, definition, ipa, romanization FROM term_locales
      WHERE language IN (?, ?)
        AND termId IN (SELECT termId FROM progress_cards WHERE trackId = ? UNION SELECT termId FROM progress_notebook WHERE trackId = ?)`,
    [track.sourceLanguage, track.targetLanguage, track.id, track.id],
  );
  const marks = new Set(
    (await db.getAllAsync<{ termId: string }>('SELECT termId FROM progress_marks WHERE trackId = ?', [track.id])).map((r) => r.termId),
  );

  const byTerm = new Map<string, { source?: LocaleRow; target?: LocaleRow }>();
  for (const row of locales) {
    const entry = byTerm.get(row.termId) ?? {};
    if (row.language === track.sourceLanguage) entry.source = row;
    if (row.language === track.targetLanguage) entry.target = row;
    byTerm.set(row.termId, entry);
  }
  const rows: DictionaryEntry[] = [];
  for (const [termId, { source, target }] of byTerm) {
    if (!source || !target) continue;
    rows.push({
      termId,
      text: target.text,
      reading: target.ipa,
      romanization: target.romanization,
      meaning: source.text,
      definition: source.definition,
      memorized: marks.has(termId),
    });
  }

  let entries: DictionaryEntry[];
  try {
    entries = sortEntries(rows, COLLATION[track.targetLanguage] ?? 'en');
  } catch {
    entries = [...rows].sort((a, b) => a.text.localeCompare(b.text));
  }
  return {
    trackSlug: track.slug,
    targetLanguage: track.targetLanguage,
    entries,
    memorizedCount: entries.filter((e) => e.memorized).length,
  };
}

const EMPTY_PARTICLES: ParticleState = { total: 0, memorizedCount: 0, currentId: null, lockedCount: 0, items: [] };

export async function particlesLocal(): Promise<ParticleState | null> {
  if (!(await progressReady())) return null;
  const db = await getDb();
  const track = await trackOf(db, PARTICLES_TRACK);
  // Sem a trilha no aparelho não dá para saber se ela existe no servidor: a API responde.
  if (!track) return null;

  const order = await db.getAllAsync<{ termId: string }>(
    `SELECT lt.termId AS termId
       FROM lesson_terms lt JOIN lessons l ON l.id = lt.lessonId JOIN units u ON u.id = l.unitId
      WHERE u.trackSlug = ? ORDER BY u.position, l.position, lt.position`,
    [PARTICLES_TRACK],
  );
  const locales = await db.getAllAsync<{
    termId: string;
    language: string;
    text: string;
    definition: string;
    romanization: string | null;
    usageNote: string | null;
    collocations: string;
  }>(
    `SELECT termId, language, text, definition, romanization, usageNote, collocations FROM term_locales
      WHERE language IN ('PT', 'JA') AND termId IN (${IN_TRACK})`,
    [PARTICLES_TRACK],
  );
  const examples = await db.getAllAsync<{ termId: string; sentence: string; reading: string | null; translation: string | null }>(
    `SELECT termId, sentence, reading, translation FROM examples
      WHERE language = 'JA' AND termId IN (${IN_TRACK}) ORDER BY id`,
    [PARTICLES_TRACK],
  );
  const marks = new Set(
    (await db.getAllAsync<{ termId: string }>('SELECT termId FROM progress_marks WHERE trackId = ?', [track.id])).map((r) => r.termId),
  );

  const pt = new Map(locales.filter((l) => l.language === 'PT').map((l) => [l.termId, l]));
  const ja = new Map(locales.filter((l) => l.language === 'JA').map((l) => [l.termId, l]));
  const examplesOf = new Map<string, { sentence: string; reading: string | null; translation: string | null }[]>();
  for (const e of examples) {
    examplesOf.set(e.termId, [...(examplesOf.get(e.termId) ?? []), { sentence: e.sentence, reading: e.reading, translation: e.translation }]);
  }

  const seen = new Set<string>();
  const rows: Omit<ParticleItem, 'order' | 'memorized'>[] = [];
  for (const { termId } of order) {
    const source = pt.get(termId);
    const target = ja.get(termId);
    if (seen.has(termId) || !source || !target) continue;
    seen.add(termId);
    let collocations: string[] = [];
    try {
      const parsed: unknown = JSON.parse(target.collocations);
      if (Array.isArray(parsed)) collocations = parsed.filter((c): c is string => typeof c === 'string');
    } catch {
      // sem colocações legíveis
    }
    rows.push({
      termId,
      text: target.text,
      romanization: target.romanization,
      role: source.text,
      explanation: source.definition,
      usageNote: target.usageNote,
      collocations,
      examples: examplesOf.get(termId) ?? [],
    });
  }
  if (rows.length === 0) return EMPTY_PARTICLES;

  const ids = rows.map((r) => r.termId);
  const open = unlockedCount(ids, marks);
  return {
    total: rows.length,
    memorizedCount: rows.filter((r) => marks.has(r.termId)).length,
    currentId: currentId(ids, marks),
    lockedCount: rows.length - open,
    items: rows.slice(0, open).map((row, index) => ({ ...row, order: index + 1, memorized: marks.has(row.termId) })),
  };
}
