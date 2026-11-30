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
