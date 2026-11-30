import { Module } from '@nestjs/common';
import { StatsModule } from '../stats/stats.module';
import { ParticlesController } from './particles.controller';
import { ParticlesService } from './particles.service';

@Module({
  imports: [StatsModule],
  controllers: [ParticlesController],
  providers: [ParticlesService],
  exports: [ParticlesService],
})
export class ParticlesModule {}
