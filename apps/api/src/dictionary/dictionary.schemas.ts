import { z } from 'zod';

export const markSchema = z.object({
  termId: z.string().uuid(),
  memorized: z.boolean(),
});

export type MarkInput = z.infer<typeof markSchema>;
