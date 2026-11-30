import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DictionaryService } from '../dictionary/dictionary.service';
import { NotebookService } from '../notebook/notebook.service';
import { ParticlesService } from '../particles/particles.service';
import { ProgressService } from '../progress/progress.service';
import { ReviewService } from '../review/review.service';
import { StoryService } from '../stories/story.service';
import { Op, opSchema, opTime, OpStatus, PushResult } from './sync.ops';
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

  constructor(
    private readonly prisma: PrismaService,
    private readonly progressService: ProgressService,
    private readonly reviews: ReviewService,
    private readonly stories: StoryService,
    private readonly notebook: NotebookService,
    private readonly dictionary: DictionaryService,
    private readonly particles: ParticlesService,
  ) {}

  /**
   * Aplica, na ordem, as operações que o app guardou enquanto estava sem rede. Cada uma é
   * idempotente (o id é gravado junto com o progresso). Erro de validação ou de conteúdo
   * removido recusa só aquela operação; qualquer outro erro interrompe o lote para o app tentar de novo.
   */
  async push(userId: string, ops: unknown[]): Promise<PushResult> {
    const results: PushResult['results'] = [];
    for (const raw of ops) {
      const parsed = opSchema.safeParse(raw);
      if (!parsed.success) {
        const id = (raw as { id?: unknown } | null)?.id;
        results.push({ id: typeof id === 'string' ? id : '', status: 'rejected' });
        continue;
      }
      results.push({ id: parsed.data.id, status: await this.applyOp(userId, parsed.data) });
    }
    return { results };
  }

  private async applyOp(userId: string, op: Op): Promise<OpStatus> {
    const mark = { id: op.id, at: opTime(op.at) };
    try {
      switch (op.kind) {
        case 'level':
          await this.progressService.completeLevel(userId, op.levelId, op.results, mark);
          break;
        case 'lesson':
          await this.progressService.completeLesson(userId, op.lessonId, op.results, mark);
          break;
        case 'review':
          await this.reviews.submit(userId, op.slug, op.results, mark);
          break;
        case 'story':
          await this.stories.complete(userId, op.storyId, op.correct, mark);
          break;
        case 'notebook_touch':
          await this.notebook.touch(userId, op.slug, { termId: op.termId, answer: op.answer }, mark);
          break;
        case 'notebook_master':
          await this.notebook.master(userId, op.slug, op.termId, mark);
          break;
        case 'mark':
          await this.dictionary.mark(userId, op.slug, op.termId, op.memorized, mark);
          break;
        case 'particle_memorize':
          await this.particles.memorize(userId, op.termId, mark);
          break;
        case 'particle_practice':
          await this.particles.practice(userId, { correct: op.correct, total: op.total }, mark);
          break;
      }
      return 'ok';
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return 'duplicate';
      if (error instanceof NotFoundException || error instanceof BadRequestException) return 'rejected';
      throw error;
    }
  }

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
    const [stats, marks, completions, cards, runs, notebook] = await Promise.all([
      this.prisma.userStats.findUnique({ where: { userId } }),
      this.prisma.dictionaryMark.findMany({ where: { userId }, select: { trackId: true, termId: true } }),
      this.prisma.lessonCompletion.findMany({ where: { userId }, select: { lessonId: true, levelId: true, score: true } }),
      this.prisma.reviewCard.findMany({ where: { userId }, select: { trackId: true, termId: true, due: true, reps: true } }),
      this.prisma.storyCompletion.findMany({ where: { userId }, select: { storyId: true, score: true } }),
      this.prisma.notebookEntry.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        select: { trackId: true, termId: true, status: true, touches: true, touchDay: true, misses: true },
      }),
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
      memorizedWords: marks.length,
      marks,
      notebook,
      completions,
      cards: cards.map((card) => ({ trackId: card.trackId, termId: card.termId, due: card.due.toISOString(), reps: card.reps })),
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
