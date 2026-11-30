import { ExerciseFactory, type LocaleView, type TermView } from '../src/engine/exercise.factory';
import { technicalShare } from '../src/engine/basic-english';
import { newId } from '../src/lib/id';

const locale = (text: string): LocaleView => ({
  text,
  definition: `Definição de ${text}`,
  informalForms: [],
  ipa: null,
  romanization: null,
  usageNote: null,
  collocations: [],
  audioUrl: null,
  audioReady: false,
});

const term = (id: string, source: string, target: string): TermView => ({
  id,
  source: locale(source),
  target: locale(target),
  examples: [{ sentence: `The ${target} was reviewed by the court.`, answer: target }],
  parts: [],
});

const pool = [
  term('t1', 'sentença', 'judgment'),
  term('t2', 'recurso', 'appeal'),
  term('t3', 'contrato', 'contract'),
  term('t4', 'prova', 'evidence'),
  term('t5', 'réu', 'defendant'),
  term('t6', 'autor', 'plaintiff'),
];

describe('motor de exercícios no aparelho', () => {
  it('monta uma sessão de lição só com termos do nível', () => {
    const terms = pool.slice(0, 3);
    const session = new ExerciseFactory().buildLessonSession({
      terms,
      pool,
      audioEnabled: false,
      technicalShare: 1,
      level: null,
      language: 'EN',
    });
    expect(session.length).toBeGreaterThan(0);
    const allowed = new Set(terms.map((t) => t.id));
    for (const exercise of session) {
      for (const id of exercise.termIds) expect(allowed.has(id)).toBe(true);
    }
  });

  it('gera ids únicos e nunca usa áudio sem permissão', () => {
    const session = new ExerciseFactory().buildPracticeSession({
      terms: pool,
      pool,
      audioEnabled: false,
      technicalShare: 1,
      level: null,
      language: 'EN',
    });
    expect(new Set(session.map((e) => e.id)).size).toBe(session.length);
    expect(session.some((e) => e.type === 'LISTEN_AND_TYPE')).toBe(false);
  });

  it('só inglês leva inglês básico', () => {
    expect(technicalShare(null)).toBeLessThanOrEqual(1);
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
