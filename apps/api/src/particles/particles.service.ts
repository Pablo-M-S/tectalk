import { BadRequestException, Injectable } from '@nestjs/common';
import { claimOp, OpMark } from '../common/op-mark';
import { PrismaService } from '../prisma/prisma.service';
import { XP_PER_CORRECT_REVIEW } from '../progress/xp.rules';
import { StatsService } from '../stats/stats.service';
import { currentId, unlockedCount } from './particles.rules';

export const PARTICLES_TRACK = 'particulas-pt-ja';

interface ParticleRow {
  termId: string;
  text: string;
  romanization: string | null;
  role: string;
  explanation: string;
  usageNote: string | null;
  collocations: string[];
  examples: { sentence: string; reading: string | null; translation: string | null }[];
}

@Injectable()
export class ParticlesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
  ) {}

  /** Só as partículas já liberadas vão para o app; as seguintes aparecem apenas como contagem. */
  async state(userId: string) {
    const track = await this.prisma.track.findFirst({ where: { slug: PARTICLES_TRACK, status: 'PUBLISHED' } });
    if (!track) return this.empty();

    const rows = await this.rows(track.id);
    const marks = await this.prisma.dictionaryMark.findMany({
      where: { userId, trackId: track.id },
      select: { termId: true },
    });
    const memorized = new Set(marks.map((m) => m.termId));
    const order = rows.map((r) => r.termId);
    const open = unlockedCount(order, memorized);

    return {
      total: rows.length,
      memorizedCount: rows.filter((r) => memorized.has(r.termId)).length,
      currentId: currentId(order, memorized),
      lockedCount: rows.length - open,
      items: rows.slice(0, open).map((row, index) => ({
        ...row,
        order: index + 1,
        memorized: memorized.has(row.termId),
      })),
    };
  }

  /** Marca a partícula em estudo como memorizada. Conta como palavra no Level e libera a próxima. */
  async memorize(userId: string, termId: string, op?: OpMark) {
    const track = await this.prisma.track.findFirstOrThrow({ where: { slug: PARTICLES_TRACK, status: 'PUBLISHED' } });
    const current = (await this.state(userId)).currentId;
    if (current !== termId) throw new BadRequestException('Memorize as partículas na ordem em que são liberadas');

    await this.prisma.$transaction(async (tx) => {
      await claimOp(tx, userId, 'particle_memorize', op);
      await tx.dictionaryMark.upsert({
        where: { userId_termId_trackId: { userId, termId, trackId: track.id } },
        create: { userId, termId, trackId: track.id },
        update: {},
      });
    });
    return this.state(userId);
  }

  /** Registra um ciclo de prática: mantém a sequência de dias e dá XP pelos acertos. */
  async practice(userId: string, input: { correct: number; total: number }, op?: OpMark) {
    const state = await this.state(userId);
    if (input.total > state.items.length) throw new BadRequestException('Total maior que as partículas liberadas');
    const xpEarned = input.correct * XP_PER_CORRECT_REVIEW;
    const now = op?.at ?? new Date();
    const stats = await this.prisma.$transaction(async (tx) => {
      await claimOp(tx, userId, 'particle_practice', op);
      return this.stats.registerActivity(tx, userId, xpEarned, now);
    });
    return { correct: input.correct, total: input.total, xpEarned, stats };
  }

  private empty() {
    return { total: 0, memorizedCount: 0, currentId: null, lockedCount: 0, items: [] };
  }

  /** Partículas na ordem do curso (unidade, lição e posição). */
  private async rows(trackId: string): Promise<ParticleRow[]> {
    const links = await this.prisma.lessonTerm.findMany({
      where: { lesson: { status: 'PUBLISHED', unit: { trackId } } },
      orderBy: [{ lesson: { unit: { position: 'asc' } } }, { lesson: { position: 'asc' } }, { position: 'asc' }],
      include: {
        term: {
          include: {
            locales: true,
            examples: { where: { language: 'JA' }, orderBy: { id: 'asc' } },
          },
        },
      },
    });

    const rows: ParticleRow[] = [];
    for (const link of links) {
      const source = link.term.locales.find((l) => l.language === 'PT');
      const target = link.term.locales.find((l) => l.language === 'JA');
      if (!source || !target || link.term.status !== 'PUBLISHED') continue;
      rows.push({
        termId: link.termId,
        text: target.text,
        romanization: target.romanization,
        role: source.text,
        explanation: source.definition,
        usageNote: target.usageNote,
        collocations: target.collocations,
        examples: link.term.examples.map((e) => ({ sentence: e.sentence, reading: e.reading, translation: e.translation })),
      });
    }
    return rows;
  }
}
