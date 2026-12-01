import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { env } from './config/env';
import { AuthModule } from './auth/auth.module';
import { ContentModule } from './content/content.module';
import { DictionaryModule } from './dictionary/dictionary.module';
import { HealthModule } from './health/health.module';
import { NotebookModule } from './notebook/notebook.module';
import { ParticlesModule } from './particles/particles.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProgressModule } from './progress/progress.module';
import { ReviewModule } from './review/review.module';
import { StatsModule } from './stats/stats.module';
import { StoryModule } from './stories/story.module';
import { SyncModule } from './sync/sync.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: env.RATE_LIMIT_PER_MIN }]),
    PrismaModule,
    AuthModule,
    ContentModule,
    StatsModule,
    ReviewModule,
    ProgressModule,
    NotebookModule,
    DictionaryModule,
    ParticlesModule,
    StoryModule,
    SyncModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
