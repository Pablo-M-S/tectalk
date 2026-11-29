import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MemorizeInput, memorizeSchema, PracticeInput, practiceSchema } from './particles.schemas';
import { ParticlesService } from './particles.service';

@Controller('particles')
@UseGuards(JwtAuthGuard)
export class ParticlesController {
  constructor(private readonly particles: ParticlesService) {}

  @Get()
  state(@CurrentUser() user: AuthUser) {
    return this.particles.state(user.id);
  }

  @Post('memorize')
  @HttpCode(200)
  memorize(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(memorizeSchema)) body: MemorizeInput) {
    return this.particles.memorize(user.id, body.termId);
  }

  @Post('practice')
  @HttpCode(200)
  practice(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(practiceSchema)) body: PracticeInput) {
    return this.particles.practice(user.id, body);
  }
}
