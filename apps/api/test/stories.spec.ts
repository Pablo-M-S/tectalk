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

describe('histórias como eventos da trilha', () => {
  const contentDir = join(__dirname, '..', 'prisma', 'content');
  const lessonOrder = (trackSlug: string): string[] => {
    for (const name of readdirSync(contentDir).filter((n) => n.endsWith('.json'))) {
      const data = JSON.parse(readFileSync(join(contentDir, name), 'utf-8')) as {
        track?: { slug?: string };
        units?: { slug: string; lessons: { slug: string }[] }[];
      };
      if (data.track?.slug === trackSlug) return (data.units ?? []).flatMap((u) => u.lessons.map((l) => `${u.slug}/${l.slug}`));
    }
    return [];
  };

  it.each(files)('$name: aparece a cada 2 ou 3 lições', ({ data }) => {
    const order = lessonOrder(data.trackSlug);
    expect(order.length).toBeGreaterThan(0);
    const positions = [...new Set(data.stories.map((s) => order.indexOf(s.lesson) + 1))].sort((a, b) => a - b);
    expect(positions.every((p) => p > 0)).toBe(true);
    let previous = 0;
    for (const position of positions) {
      expect([2, 3]).toContain(position - previous);
      previous = position;
    }
  });
});
