import { z } from 'zod';
import { resultSchema } from '../review/review.schemas';

const base = {
  id: z.string().uuid(),
  /** Hora em que o aluno fez a atividade, no aparelho. */
  at: z.string().datetime(),
};

const results = z.array(resultSchema).min(1).max(100);

export const opSchema = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('level'), levelId: z.string().uuid(), results }),
  z.object({ ...base, kind: z.literal('lesson'), lessonId: z.string().uuid(), results }),
  z.object({ ...base, kind: z.literal('review'), slug: z.string().min(1).max(100), results }),
  z.object({ ...base, kind: z.literal('story'), storyId: z.string().uuid(), correct: z.number().int().min(0).max(200) }),
  z.object({ ...base, kind: z.literal('notebook_touch'), slug: z.string().min(1).max(100), termId: z.string().uuid(), answer: z.string().max(120) }),
  z.object({ ...base, kind: z.literal('notebook_master'), slug: z.string().min(1).max(100), termId: z.string().uuid() }),
  z.object({ ...base, kind: z.literal('mark'), slug: z.string().min(1).max(100), termId: z.string().uuid(), memorized: z.boolean() }),
  z.object({ ...base, kind: z.literal('particle_memorize'), termId: z.string().uuid() }),
  z.object({
    ...base,
    kind: z.literal('particle_practice'),
    correct: z.number().int().min(0).max(200),
    total: z.number().int().min(1).max(200),
  }),
]);

/** Cada item é validado sozinho: uma operação malformada é recusada sem derrubar o lote. */
export const pushSchema = z.object({ ops: z.array(z.unknown()).max(50) });

export type Op = z.infer<typeof opSchema>;
export type PushInput = z.infer<typeof pushSchema>;

export type OpStatus = 'ok' | 'duplicate' | 'rejected';

export interface PushResult {
  results: { id: string; status: OpStatus }[];
}

/** Uma operação feita offline não pode estar no futuro; relógio adiantado vira "agora". */
export function opTime(at: string, now = new Date()): Date {
  const parsed = new Date(at);
  return parsed.getTime() > now.getTime() ? now : parsed;
}
