import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { StoryController } from './story.controller';
import { StoryService } from './story.service';

@Module({
  imports: [StatsModule],
  controllers: [StoryController],
  providers: [StoryService],
  exports: [StoryService],
})
export class StoryModule {}
