import { Module } from '@nestjs/common';
import { ReviewModule } from '../review/review.module';
import { StatsModule } from '../stats/stats.module';
import { ProgressController } from './progress.controller';
import { ProgressService } from './progress.service';

@Module({
  imports: [ReviewModule, StatsModule],
  controllers: [ProgressController],
  providers: [ProgressService],
  exports: [ProgressService],
})
export class ProgressModule {}
