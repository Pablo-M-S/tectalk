import { Module } from '@nestjs/common';
import { DictionaryModule } from '../dictionary/dictionary.module';
import { NotebookModule } from '../notebook/notebook.module';
import { ParticlesModule } from '../particles/particles.module';
import { ProgressModule } from '../progress/progress.module';
import { ReviewModule } from '../review/review.module';
import { StoryModule } from '../stories/story.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [ProgressModule, ReviewModule, StoryModule, NotebookModule, DictionaryModule, ParticlesModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
