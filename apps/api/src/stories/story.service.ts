import { Injectable, NotFoundException } from '@nestjs/common';
import { claimOp, OpMark } from '../common/op-mark';
import { PrismaService } from '../prisma/prisma.service';
import { StatsService } from '../stats/stats.service';
import { storyScore, storyXp } from './story.rules';
import { countInteractions, storyBodySchema } from './story.schema';

@Injectable()
export class StoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
  ) {}

  /** A história da lição, ou `null` quando a lição ainda não tem uma. */
  async forLesson(userId: string, lessonId: string) {
    const story = await this.prisma.story.findFirst({
      where: { lessonId, status: 'PUBLISHED', lesson: { status: 'PUBLISHED' } },
      orderBy: { position: 'asc' },
      select: { id: true, title: true, content: true },
    });
    if (!story) return { story: null };

    const runs = await this.prisma.storyCompletion.aggregate({
      where: { userId, storyId: story.id },
      _count: true,
      _max: { score: true },
    });
    const body = storyBodySchema.parse(story.content);
    return {
      story: {
        id: story.id,
        title: story.title,
        titlePt: body.titlePt,
        spaced: body.spaced,
        characters: body.characters,
        lines: body.lines,
        interactions: countInteractions(body.lines),
        completed: runs._count > 0,
        bestScore: runs._max.score,
      },
    };
  }

  async complete(userId: string, storyId: string, submittedCorrect: number, op?: OpMark) {
    const story = await this.prisma.story.findFirst({
      where: { id: storyId, status: 'PUBLISHED', lesson: { status: 'PUBLISHED' } },
      select: { id: true, content: true },
    });
    if (!story) throw new NotFoundException('História não encontrada');

    const total = countInteractions(storyBodySchema.parse(story.content).lines);
    const correct = Math.min(submittedCorrect, total);
    const score = storyScore(correct, total);
    const previous = await this.prisma.storyCompletion.count({ where: { userId, storyId } });
    const xpEarned = storyXp(correct, total, previous);
    const now = op?.at ?? new Date();

    return this.prisma.$transaction(async (tx) => {
      await claimOp(tx, userId, 'story', op);
      await tx.storyCompletion.create({ data: { userId, storyId, score, xpEarned } });
      const stats = await this.stats.registerActivity(tx, userId, xpEarned, now);
      return { score, correct, total, xpEarned, stats };
    });
  }
}
