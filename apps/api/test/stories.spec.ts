import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { countInteractions, storyFileSchema, storyProblems } from '../src/stories/story.schema';

const dir = join(__dirname, '..', 'prisma', 'stories');
const files = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => ({ name, data: storyFileSchema.parse(JSON.parse(readFileSync(join(dir, name), 'utf-8'))) }));

describe('histórias (conteúdo)', () => {
  it('há ao menos um arquivo de histórias', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('$name: roteiros válidos', ({ data }) => {
    for (const entry of data.stories) expect(storyProblems(entry)).toEqual([]);
  });

  it.each(files)('$name: slug único por lição', ({ data }) => {
    const keys = data.stories.map((s) => `${s.lesson}/${s.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(files)('$name: cada história pede respostas', ({ data }) => {
    for (const entry of data.stories) expect(countInteractions(entry.lines)).toBeGreaterThanOrEqual(3);
  });
});

describe('histórias como eventos entre os níveis', () => {
  const contentDir = join(__dirname, '..', 'prisma', 'content');
  const levelCounts = (trackSlug: string): Map<string, number> => {
    const counts = new Map<string, number>();
    for (const name of readdirSync(contentDir).filter((n) => n.endsWith('.json'))) {
      const data = JSON.parse(readFileSync(join(contentDir, name), 'utf-8')) as {
        track?: { slug?: string };
        units?: { slug: string; lessons: { slug: string; levels?: unknown[] }[] }[];
      };
      if (data.track?.slug !== trackSlug) continue;
      for (const unit of data.units ?? []) for (const lesson of unit.lessons) counts.set(`${unit.slug}/${lesson.slug}`, lesson.levels?.length ?? 0);
    }
    return counts;
  };

  it.each(files)('$name: aparece a cada 2 ou 3 níveis dentro da lição', ({ data }) => {
    const counts = levelCounts(data.trackSlug);
    const byLesson = new Map<string, number[]>();
    for (const entry of data.stories) byLesson.set(entry.lesson, [...(byLesson.get(entry.lesson) ?? []), entry.afterLevel]);

    for (const [lesson, after] of byLesson) {
      const total = counts.get(lesson);
      expect(total).toBeGreaterThan(0);
      const sorted = [...after].sort((a, b) => a - b);
      let previous = 0;
      for (const level of sorted) {
        expect([2, 3]).toContain(level - previous);
        expect(level).toBeLessThanOrEqual(total as number);
        previous = level;
      }
    }
  });
});
