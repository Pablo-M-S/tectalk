import { Body, Controller, Get, HttpCode, Param, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/current-user.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PushInput, pushSchema } from './sync.ops';
import { SyncService } from './sync.service';

@Controller('sync')
@UseGuards(JwtAuthGuard)
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  /** Trilhas publicadas e a versão de conteúdo de cada uma. */
  @Get('manifest')
  manifest() {
    return this.sync.manifest();
  }

  /** Retrato do progresso do usuário: XP, ofensiva, níveis concluídos e cartões de revisão. */
  @Get('progress')
  progress(@CurrentUser() user: AuthUser) {
    return this.sync.progress(user.id);
  }

  /** Operações guardadas no aparelho enquanto estava sem rede, em ordem. Reenviar é seguro. */
  @Post('push')
  @HttpCode(200)
  push(@CurrentUser() user: AuthUser, @Body(new ZodValidationPipe(pushSchema)) body: PushInput) {
    return this.sync.push(user.id, body.ops);
  }

  /** Pacote completo de uma trilha, em gzip (o app descompacta sozinho). */
  @Get('tracks/:slug')
  async pack(@Param('slug') slug: string, @Res() res: Response): Promise<void> {
    const { body, version } = await this.sync.packGzip(slug);
    res
      .status(200)
      .set({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Encoding': 'gzip',
        ETag: `"${slug}-${version}"`,
        'Cache-Control': 'private, no-cache',
      })
      .send(body);
  }
}
