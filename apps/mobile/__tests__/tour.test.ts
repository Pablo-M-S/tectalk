import { parseSeen, tourKey, withSeen } from '../src/lib/tour-seen';
import { alphabetsTour, dictionaryTour, gameTour, lessonsTour, notebookTour, particlesTour } from '../src/lib/tour-content';

describe('tutorial de primeira vez', () => {
  it('usa uma chave válida para o SecureStore', () => {
    expect(tourKey('clx9/ab:12')).toBe('tectalk.tour.clx9_ab_12');
  });

  it('lê só ids conhecidos e ignora dado corrompido', () => {
    expect(parseSeen(null)).toEqual([]);
    expect(parseSeen('{oops')).toEqual([]);
    expect(parseSeen('{"a":1}')).toEqual([]);
    expect(parseSeen('["lessons","x",3,"notebook","dictionaryHint"]')).toEqual(['lessons', 'notebook', 'dictionaryHint']);
  });

  it('marca como visto sem duplicar', () => {
    expect(withSeen([], 'lessons')).toEqual(['lessons']);
    expect(withSeen(['lessons'], 'lessons')).toEqual(['lessons']);
    expect(withSeen(['lessons'], 'notebook')).toEqual(['lessons', 'notebook']);
  });

  it('cada página tem título único e texto', () => {
    for (const slides of [lessonsTour, notebookTour(3), dictionaryTour, alphabetsTour, particlesTour, gameTour]) {
      expect(new Set(slides.map((s) => s.title)).size).toBe(slides.length);
      expect(slides.every((s) => s.body.length > 30 && s.icons.length > 0)).toBe(true);
    }
    expect(notebookTour(3)[1].body).toContain('3 vezes');
  });
});
