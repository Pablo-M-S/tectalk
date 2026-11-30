import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { chunk, Manifest, PackTerm, ProgressSnapshot, TrackPack } from './sync.pack';

const gzipAsync = promisify(gzip);

interface Cached {
  version: number;
  body: Buffer;
}

@Injectable()
export class SyncService {
  /** Pacotes já compactados, por trilha. Só valem enquanto a versão da trilha for a mesma. */
  private readonly cache = new Map<string, Cached>();

  constructor(private readonly prisma: PrismaService) {}

  async manifest(): Promise<Manifest> {
    const tracks = await this.prisma.track.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { position: 'asc' },
      select: { slug: true, targetLanguage: true, contentVersion: true },
    });
    return {
      tracks: tracks.map((t) => ({ slug: t.slug, targetLanguage: t.targetLanguage, version: t.contentVersion })),
    };
  }

  /** Tudo o que o app precisa do progresso do usuário para montar as telas sem consultar o servidor. */
  async progress(userId: string): Promise<ProgressSnapshot> {
    const [stats, memorizedWords, completions, cards, runs] = await Promise.all([
      this.prisma.userStats.findUnique({ where: { userId } }),
      this.prisma.dictionaryMark.count({ where: { userId } }),
      this.prisma.lessonCompletion.findMany({ where: { userId }, select: { lessonId: true, levelId: true, score: true } }),
      this.prisma.reviewCard.findMany({ where: { userId }, select: { trackId: true, termId: true, due: true } }),
      this.prisma.storyCompletion.findMany({ where: { userId }, select: { storyId: true, score: true } }),
    ]);

    const bestRun = new Map<string, number>();
    for (const run of runs) bestRun.set(run.storyId, Math.max(bestRun.get(run.storyId) ?? 0, run.score));

    return {
      stats: {
        xp: stats?.xp ?? 0,
        currentStreak: stats?.currentStreak ?? 0,
        longestStreak: stats?.longestStreak ?? 0,
        lastActiveOn: stats?.lastActiveOn ?? null,
      },
      memorizedWords,
      completions,
      cards: cards.map((card) => ({ trackId: card.trackId, termId: card.termId, due: card.due.toISOString() })),
      storyRuns: [...bestRun].map(([storyId, score]) => ({ storyId, score })),
    };
  }

  /** Pacote da trilha, já em gzip. */
  async packGzip(slug: string): Promise<Cached> {
    const head = await this.prisma.track.findFirst({
      where: { slug, status: 'PUBLISHED' },
      select: { contentVersion: true },
    });
    if (!head) throw new NotFoundException('Trilha não encontrada');

    const cached = this.cache.get(slug);
    if (cached && cached.version === head.contentVersion) return cached;

    const pack = await this.buildPack(slug);
    const entry = { version: pack.version, body: await gzipAsync(Buffer.from(JSON.stringify(pack), 'utf-8')) };
    this.cache.set(slug, entry);
    return entry;
  }

  private async buildPack(slug: string): Promise<TrackPack> {
    const track = await this.prisma.track.findFirst({
      where: { slug, status: 'PUBLISHED' },
      include: {
        units: {
          orderBy: { position: 'asc' },
          include: {
            lessons: {
              where: { status: 'PUBLISHED' },
              orderBy: { position: 'asc' },
              include: {
                terms: { orderBy: { position: 'asc' }, select: { termId: true } },
                levels: {
                  orderBy: { position: 'asc' },
                  include: { terms: { orderBy: { position: 'asc' }, select: { termId: true } } },
                },
                stories: { where: { status: 'PUBLISHED' }, orderBy: { position: 'asc' } },
              },
            },
          },
        },
      },
    });
    if (!track) throw new NotFoundException('Trilha não encontrada');

    const lessons = track.units.flatMap((unit) => unit.lessons);
    const termIds = [...new Set(lessons.flatMap((lesson) => lesson.terms.map((t) => t.termId)))];
    const languages = [track.sourceLanguage, track.targetLanguage];

    const terms: PackTerm[] = [];
    const morphemeIds = new Set<string>();
    for (const ids of chunk(termIds, 400)) {
      const rows = await this.prisma.term.findMany({
        where: { id: { in: ids } },
        include: {
          locales: { where: { language: { in: languages } } },
          examples: { where: { language: track.targetLanguage } },
          morphemes: { where: { language: track.targetLanguage }, orderBy: { position: 'asc' } },
        },
      });
      for (const row of rows) {
        row.morphemes.forEach((m) => morphemeIds.add(m.morphemeId));
        terms.push({
          id: row.id,
          slug: row.slug,
          domain: row.domain,
          locales: Object.fromEntries(
            row.locales.map((l) => [
              l.language,
              {
                text: l.text,
                definition: l.definition,
                informalForms: l.informalForms,
                partOfSpeech: l.partOfSpeech,
                ipa: l.ipa,
                romanization: l.romanization,
                usageNote: l.usageNote,
                collocations: l.collocations,
              },
            ]),
          ),
          examples: row.examples.map((e) => ({
            id: e.id,
            sentence: e.sentence,
            answer: e.answer,
            documentType: e.documentType,
            translation: e.translation,
            reading: e.reading,
          })),
          segments: row.morphemes.map((m) => ({ position: m.position, segment: m.segment, morphemeId: m.morphemeId })),
        });
      }
    }

    const morphemes: TrackPack['morphemes'] = [];
    for (const ids of chunk([...morphemeIds], 400)) {
      const rows = await this.prisma.morpheme.findMany({ where: { id: { in: ids } } });
      morphemes.push(...rows.map((m) => ({ id: m.id, form: m.form, kind: m.kind, origin: m.origin, meanings: m.meanings })));
    }

    return {
      version: track.contentVersion,
      track: {
        id: track.id,
        slug: track.slug,
        title: track.title,
        description: track.description,
        profession: track.profession,
        sourceLanguage: track.sourceLanguage,
        targetLanguage: track.targetLanguage,
        position: track.position,
      },
      units: track.units.map((unit) => ({
        id: unit.id,
        slug: unit.slug,
        title: unit.title,
        position: unit.position,
        lessons: unit.lessons.map((lesson) => ({
          id: lesson.id,
          slug: lesson.slug,
          title: lesson.title,
          position: lesson.position,
          termIds: lesson.terms.map((t) => t.termId),
          levels: lesson.levels.map((level) => ({
            id: level.id,
            position: level.position,
            title: level.title,
            termIds: level.terms.map((t) => t.termId),
          })),
        })),
      })),
      terms,
      morphemes,
      stories: lessons.flatMap((lesson) =>
        lesson.stories.map((s) => ({
          id: s.id,
          lessonId: lesson.id,
          slug: s.slug,
          title: s.title,
          position: s.position,
          content: s.content,
        })),
      ),
    };
  }
}
