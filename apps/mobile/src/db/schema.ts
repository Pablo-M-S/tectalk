/**
 * Banco local (SQLite). Cada item de MIGRATIONS leva o banco de uma versão à seguinte;
 * a versão atual fica em PRAGMA user_version. Nunca edite um item já publicado: acrescente outro.
 * Os IDs são os mesmos do servidor, para o progresso apontar para o conteúdo certo.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE tracks (
    slug TEXT PRIMARY KEY NOT NULL,
    id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    profession TEXT NOT NULL,
    sourceLanguage TEXT NOT NULL,
    targetLanguage TEXT NOT NULL,
    position INTEGER NOT NULL,
    version INTEGER NOT NULL
  );
  CREATE TABLE units (
    id TEXT PRIMARY KEY NOT NULL,
    trackSlug TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE INDEX units_track ON units(trackSlug, position);
  CREATE TABLE lessons (
    id TEXT PRIMARY KEY NOT NULL,
    unitId TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE INDEX lessons_unit ON lessons(unitId, position);
  CREATE TABLE levels (
    id TEXT PRIMARY KEY NOT NULL,
    lessonId TEXT NOT NULL,
    position INTEGER NOT NULL,
    title TEXT
  );
  CREATE INDEX levels_lesson ON levels(lessonId, position);
  CREATE TABLE terms (
    id TEXT PRIMARY KEY NOT NULL,
    slug TEXT NOT NULL,
    domain TEXT NOT NULL
  );
  CREATE TABLE term_locales (
    termId TEXT NOT NULL,
    language TEXT NOT NULL,
    text TEXT NOT NULL,
    definition TEXT NOT NULL,
    informalForms TEXT NOT NULL,
    partOfSpeech TEXT NOT NULL,
    ipa TEXT,
    romanization TEXT,
    usageNote TEXT,
    collocations TEXT NOT NULL,
    PRIMARY KEY (termId, language)
  );
  CREATE TABLE examples (
    id TEXT PRIMARY KEY NOT NULL,
    termId TEXT NOT NULL,
    language TEXT NOT NULL,
    sentence TEXT NOT NULL,
    answer TEXT NOT NULL,
    documentType TEXT,
    translation TEXT,
    reading TEXT
  );
  CREATE INDEX examples_term ON examples(termId, language);
  CREATE TABLE morphemes (
    id TEXT PRIMARY KEY NOT NULL,
    form TEXT NOT NULL,
    kind TEXT NOT NULL,
    origin TEXT NOT NULL,
    meanings TEXT NOT NULL
  );
  CREATE TABLE term_morphemes (
    termId TEXT NOT NULL,
    language TEXT NOT NULL,
    position INTEGER NOT NULL,
    segment TEXT NOT NULL,
    morphemeId TEXT NOT NULL,
    PRIMARY KEY (termId, language, position)
  );
  CREATE TABLE lesson_terms (
    lessonId TEXT NOT NULL,
    termId TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (lessonId, termId)
  );
  CREATE INDEX lesson_terms_order ON lesson_terms(lessonId, position);
  CREATE TABLE level_terms (
    levelId TEXT NOT NULL,
    termId TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (levelId, termId)
  );
  CREATE INDEX level_terms_order ON level_terms(levelId, position);
  CREATE TABLE stories (
    id TEXT PRIMARY KEY NOT NULL,
    lessonId TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    position INTEGER NOT NULL,
    content TEXT NOT NULL
  );
  CREATE INDEX stories_lesson ON stories(lessonId, position);
  `,
  `
  CREATE TABLE progress_stats (
    id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
    xp INTEGER NOT NULL,
    currentStreak INTEGER NOT NULL,
    longestStreak INTEGER NOT NULL,
    lastActiveOn TEXT,
    memorizedWords INTEGER NOT NULL
  );
  CREATE TABLE progress_completions (
    lessonId TEXT NOT NULL,
    levelId TEXT,
    score REAL NOT NULL
  );
  CREATE INDEX progress_completions_lesson ON progress_completions(lessonId);
  CREATE TABLE progress_cards (
    trackId TEXT NOT NULL,
    termId TEXT NOT NULL,
    due INTEGER NOT NULL,
    PRIMARY KEY (trackId, termId)
  );
  CREATE TABLE progress_stories (
    storyId TEXT PRIMARY KEY NOT NULL,
    score REAL NOT NULL
  );
  `,
  `
  ALTER TABLE progress_cards ADD COLUMN reps INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE outbox (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    id TEXT NOT NULL UNIQUE,
    userId TEXT NOT NULL,
    body TEXT NOT NULL,
    createdAt INTEGER NOT NULL
  );
  `,
  `
  CREATE TABLE progress_marks (
    trackId TEXT NOT NULL,
    termId TEXT NOT NULL,
    PRIMARY KEY (trackId, termId)
  );
  CREATE TABLE progress_notebook (
    trackId TEXT NOT NULL,
    termId TEXT NOT NULL,
    status TEXT NOT NULL,
    touches INTEGER NOT NULL,
    touchDay TEXT NOT NULL,
    misses INTEGER NOT NULL,
    PRIMARY KEY (trackId, termId)
  );
  CREATE TABLE meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];
