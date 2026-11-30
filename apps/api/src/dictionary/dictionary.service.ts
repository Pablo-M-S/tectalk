import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { claimOp, OpMark } from '../common/op-mark';
import { PrismaService } from '../prisma/prisma.service';
import { DictionaryRow, sortEntries, studiedIds } from './dictionary.rules';

const COLLATION: Record<string, string> = { EN: 'en', PT: 'pt', ES: 'es', DE: 'de', JA: 'ja', ZH: 'zh' };

@Injectable()
export class DictionaryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Só entram termos que o usuário já estudou nesta trilha. */
  async list(userId: string, trackSlug: string) {
    const track = await this.requireTrack(trackSlug);
    const studied = await this.studied(userId, track.id);
    const marks = await this.prisma.dictionaryMark.findMany({
      where: { userId, trackId: track.id },
      select: { termId: true },
    });
    const memorized = new Set(marks.map((m) => m.termId));

    const terms = studied.size
      ? await this.prisma.term.findMany({
          where: { id: { in: [...studied] }, status: 'PUBLISHED' },
          include: { locales: { where: { language: { in: [track.sourceLanguage, track.targetLanguage] } } } },
        })
      : [];

    const rows: DictionaryRow[] = [];
    for (const term of terms) {
      const source = term.locales.find((l) => l.language === track.sourceLanguage);
      const target = term.locales.find((l) => l.language === track.targetLanguage);
      if (!source || !target) continue;
      rows.push({
        termId: term.id,
        text: target.text,
        reading: target.ipa,
        romanization: target.romanization,
        meaning: source.text,
        definition: source.definition,
        memorized: memorized.has(term.id),
      });
    }

    const entries = sortEntries(rows, COLLATION[track.targetLanguage] ?? 'en');
    return {
      trackSlug: track.slug,
      targetLanguage: track.targetLanguage,
      entries,
      memorizedCount: entries.filter((e) => e.memorized).length,
    };
  }

  async mark(userId: string, trackSlug: string, termId: string, memorized: boolean, op?: OpMark) {
    const track = await this.requireTrack(trackSlug);
    const key = { userId_termId_trackId: { userId, termId, trackId: track.id } };

    if (memorized) {
      // Uma marca vinda da fila offline pode se referir a um lote do caderno aberto só no aparelho:
      // basta o termo pertencer à trilha.
      const known = op
        ? (await this.prisma.lessonTerm.findFirst({ where: { termId, lesson: { unit: { trackId: track.id } } }, select: { termId: true } })) !== null
        : (await this.studied(userId, track.id)).has(termId);
      if (!known) throw new BadRequestException('Esta palavra ainda não foi estudada');
    }

    await this.prisma.$transaction(async (tx) => {
      await claimOp(tx, userId, 'mark', op);
      if (!memorized) {
        await tx.dictionaryMark.deleteMany({ where: { userId, termId, trackId: track.id } });
      } else {
        await tx.dictionaryMark.upsert({ where: key, create: { userId, termId, trackId: track.id }, update: {} });
      }
    });
    return { termId, memorized, total: await this.prisma.dictionaryMark.count({ where: { userId } }) };
  }

  private async studied(userId: string, trackId: string): Promise<Set<string>> {
    const [cards, entries] = await Promise.all([
      this.prisma.reviewCard.findMany({ where: { userId, trackId }, select: { termId: true } }),
      this.prisma.notebookEntry.findMany({ where: { userId, trackId }, select: { termId: true } }),
    ]);
    return studiedIds(
      cards.map((c) => c.termId),
      entries.map((e) => e.termId),
    );
  }

  private async requireTrack(slug: string) {
    const track = await this.prisma.track.findFirst({ where: { slug, status: 'PUBLISHED' } });
    if (!track) throw new NotFoundException('Trilha não encontrada');
    return track;
  }
}
