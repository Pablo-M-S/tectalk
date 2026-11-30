import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { StoryService } from './story.service';

const completeSchema = z.object({ correct: z.number().int().min(0).max(100) });
type CompleteInput = z.infer<typeof completeSchema>;

@Controller()
@UseGuards(JwtAuthGuard)
export class StoryController {
  constructor(private readonly stories: StoryService) {}

  @Get('lessons/:id/story')
  forLesson(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.stories.forLesson(user.id, id);
  }

  @Post('stories/:id/complete')
  @HttpCode(200)
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(completeSchema)) body: CompleteInput,
  ) {
    return this.stories.complete(user.id, id, body.correct);
  }
}
