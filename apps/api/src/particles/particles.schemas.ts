import { z } from 'zod';

export const memorizeSchema = z.object({
  termId: z.string().uuid(),
});

export const practiceSchema = z
  .object({
    correct: z.number().int().min(0).max(200),
    total: z.number().int().min(1).max(200),
  })
  .refine((v) => v.correct <= v.total, { message: 'Acertos não podem passar do total' });

export type MemorizeInput = z.infer<typeof memorizeSchema>;
export type PracticeInput = z.infer<typeof practiceSchema>;
