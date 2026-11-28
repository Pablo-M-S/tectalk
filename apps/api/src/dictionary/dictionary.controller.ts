import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DictionaryService } from './dictionary.service';
import { MarkInput, markSchema } from './dictionary.schemas';

@Controller('dictionary/:trackSlug')
@UseGuards(JwtAuthGuard)
export class DictionaryController {
  constructor(private readonly dictionary: DictionaryService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Param('trackSlug') trackSlug: string) {
    return this.dictionary.list(user.id, trackSlug);
  }

  @Post('mark')
  @HttpCode(200)
  mark(
    @CurrentUser() user: AuthUser,
    @Param('trackSlug') trackSlug: string,
    @Body(new ZodValidationPipe(markSchema)) body: MarkInput,
  ) {
    return this.dictionary.mark(user.id, trackSlug, body.termId, body.memorized);
  }
}
