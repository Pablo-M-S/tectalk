import type { SQLiteDatabase } from 'expo-sqlite';
import type { TrackPack } from '@/sync/types';
import { getDb } from './database';

/** Versão de conteúdo de cada trilha que o aparelho já tem. */
export async function localVersions(): Promise<Record<string, number>> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ slug: string; version: number }>('SELECT slug, version FROM tracks');
  return Object.fromEntries(rows.map((row) => [row.slug, row.version]));
}

async function clearTrack(db: SQLiteDatabase, slug: string): Promise<void> {
  const lessons = 'SELECT l.id FROM lessons l JOIN units u ON u.id = l.unitId WHERE u.trackSlug = ?';
  await db.runAsync(`DELETE FROM stories WHERE lessonId IN (${lessons})`, [slug]);
  await db.runAsync(`DELETE FROM level_terms WHERE levelId IN (SELECT v.id FROM levels v WHERE v.lessonId IN (${lessons}))`, [slug]);
  await db.runAsync(`DELETE FROM levels WHERE lessonId IN (${lessons})`, [slug]);
  await db.runAsync(`DELETE FROM lesson_terms WHERE lessonId IN (${lessons})`, [slug]);
  await db.runAsync(`DELETE FROM lessons WHERE unitId IN (SELECT id FROM units WHERE trackSlug = ?)`, [slug]);
  await db.runAsync('DELETE FROM units WHERE trackSlug = ?', [slug]);
}

/**
 * Grava o pacote de uma trilha numa única transação: ou entra inteiro, ou o banco fica como estava.
 * Termos e morfemas são compartilhados entre trilhas, por isso são substituídos, nunca apagados.
 */
export async function applyPack(pack: TrackPack): Promise<void> {
  const db = await getDb();
  const { track } = pack;

  await db.withTransactionAsync(async () => {
    await clearTrack(db, track.slug);

    await db.runAsync(
      'INSERT OR REPLACE INTO tracks (slug, id, title, description, profession, sourceLanguage, targetLanguage, position, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [track.slug, track.id, track.title, track.description, track.profession, track.sourceLanguage, track.targetLanguage, track.position, pack.version],
    );

    for (const unit of pack.units) {
      await db.runAsync('INSERT INTO units (id, trackSlug, slug, title, position) VALUES (?, ?, ?, ?, ?)', [
        unit.id,
        track.slug,
        unit.slug,
        unit.title,
        unit.position,
      ]);
      for (const lesson of unit.lessons) {
        await db.runAsync('INSERT INTO lessons (id, unitId, slug, title, position) VALUES (?, ?, ?, ?, ?)', [
          lesson.id,
          unit.id,
          lesson.slug,
          lesson.title,
          lesson.position,
        ]);
        for (const [index, termId] of lesson.termIds.entries()) {
          await db.runAsync('INSERT OR REPLACE INTO lesson_terms (lessonId, termId, position) VALUES (?, ?, ?)', [lesson.id, termId, index + 1]);
        }
        for (const level of lesson.levels) {
          await db.runAsync('INSERT INTO levels (id, lessonId, position, title) VALUES (?, ?, ?, ?)', [level.id, lesson.id, level.position, level.title]);
          for (const [index, termId] of level.termIds.entries()) {
            await db.runAsync('INSERT OR REPLACE INTO level_terms (levelId, termId, position) VALUES (?, ?, ?)', [level.id, termId, index + 1]);
          }
        }
      }
    }

    for (const story of pack.stories) {
      await db.runAsync('INSERT INTO stories (id, lessonId, slug, title, position, content) VALUES (?, ?, ?, ?, ?, ?)', [
        story.id,
        story.lessonId,
        story.slug,
        story.title,
        story.position,
        JSON.stringify(story.content),
      ]);
    }

    for (const m of pack.morphemes) {
      await db.runAsync('INSERT OR REPLACE INTO morphemes (id, form, kind, origin, meanings) VALUES (?, ?, ?, ?, ?)', [
        m.id,
        m.form,
        m.kind,
        m.origin,
        JSON.stringify(m.meanings),
      ]);
    }

    for (const term of pack.terms) {
      await db.runAsync('INSERT OR REPLACE INTO terms (id, slug, domain) VALUES (?, ?, ?)', [term.id, term.slug, term.domain]);
      for (const [language, l] of Object.entries(term.locales)) {
        await db.runAsync(
          'INSERT OR REPLACE INTO term_locales (termId, language, text, definition, informalForms, partOfSpeech, ipa, romanization, usageNote, collocations) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [term.id, language, l.text, l.definition, JSON.stringify(l.informalForms), l.partOfSpeech, l.ipa, l.romanization, l.usageNote, JSON.stringify(l.collocations)],
        );
      }
      await db.runAsync('DELETE FROM examples WHERE termId = ? AND language = ?', [term.id, track.targetLanguage]);
      for (const e of term.examples) {
        await db.runAsync(
          'INSERT OR REPLACE INTO examples (id, termId, language, sentence, answer, documentType, translation, reading) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [e.id, term.id, track.targetLanguage, e.sentence, e.answer, e.documentType, e.translation, e.reading],
        );
      }
      await db.runAsync('DELETE FROM term_morphemes WHERE termId = ? AND language = ?', [term.id, track.targetLanguage]);
      for (const s of term.segments) {
        await db.runAsync(
          'INSERT OR REPLACE INTO term_morphemes (termId, language, position, segment, morphemeId) VALUES (?, ?, ?, ?, ?)',
          [term.id, track.targetLanguage, s.position, s.segment, s.morphemeId],
        );
      }
    }
  });
}
