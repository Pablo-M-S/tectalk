import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { storyFileSchema, storyProblems } from '../src/stories/story.schema';

// Uso: tsx prisma/seed-stories.ts [arquivo.json]. Sem argumento, lê tudo de prisma/stories.
// As lições precisam existir (rode o seed de termos antes). O seed é idempotente.
async function main(): Promise<void> {
  const dir = join(__dirname, 'stories');
  const files = process.argv[2]
    ? [resolve(process.argv[2])]
    : readdirSync(dir)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => join(dir, name));

  const prisma = new PrismaClient();
  try {
    for (const file of files) {
      const parsed = storyFileSchema.parse(JSON.parse(readFileSync(file, 'utf-8')));
      const problems = parsed.stories.flatMap((entry) => storyProblems(entry));
      if (problems.length > 0) throw new Error(`${file}:\n- ${problems.join('\n- ')}`);

      let count = 0;
      const keep: string[] = [];
      for (const entry of parsed.stories) {
        const [unitSlug, lessonSlug] = entry.lesson.split('/');
        const lesson = await prisma.lesson.findFirst({
          where: { slug: lessonSlug, unit: { slug: unitSlug, track: { slug: parsed.trackSlug } } },
          select: { id: true },
        });
        if (!lesson) {
          console.warn(`Lição não encontrada, história ignorada: ${parsed.trackSlug} ${entry.lesson}`);
          continue;
        }
        const { slug, title, position } = entry;
        const { titlePt, spaced, characters, lines, afterLevel } = entry;
        const content = { titlePt, spaced, characters, lines, afterLevel } as unknown as Prisma.InputJsonValue;
        const saved = await prisma.story.upsert({
          where: { lessonId_slug: { lessonId: lesson.id, slug } },
          create: { lessonId: lesson.id, slug, title, position, content, status: parsed.status },
          update: { title, position, content, status: parsed.status },
          select: { id: true },
        });
        keep.push(saved.id);
        count++;
      }
      // Histórias que saíram do arquivo (ou mudaram de lição) deixam de aparecer na trilha.
      const retired = await prisma.story.updateMany({
        where: { id: { notIn: keep }, status: 'PUBLISHED', lesson: { unit: { track: { slug: parsed.trackSlug } } } },
        data: { status: 'DRAFT' },
      });
      if (count > 0 || retired.count > 0) {
        await prisma.track.updateMany({ where: { slug: parsed.trackSlug }, data: { contentVersion: { increment: 1 } } });
      }
      console.log(`Histórias (${parsed.trackSlug}): ${count} gravada(s), ${retired.count} retirada(s).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
