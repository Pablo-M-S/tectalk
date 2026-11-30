import { z } from 'zod';

/** Trecho de uma fala, sem espaços nas pontas. A frase é a junção dos `t`; `pt` é a tradução ao tocar o trecho. */
const chunkSchema = z.object({
  t: z.string().min(1),
  pt: z.string().min(1).optional(),
  /** Se presente, o trecho é uma lacuna: `t` é a resposta certa e `options` inclui `t`. */
  options: z.array(z.string().min(1)).min(3).max(4).optional(),
});

const lineText = {
  chunks: z.array(chunkSchema).min(1),
  pt: z.string().min(1),
};

const lineSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('narration'), ...lineText }),
  z.object({ type: z.literal('say'), speaker: z.string().min(1), ...lineText }),
  z.object({
    type: z.literal('question'),
    prompt: z.string().min(1),
    promptPt: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(4),
    correct: z.number().int().min(0),
  }),
]);

const characterSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  emoji: z.string().min(1),
  gender: z.enum(['male', 'female']),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export const storyBodySchema = z.object({
  titlePt: z.string().min(1),
  /** Idiomas com espaço entre palavras (EN, ES, DE) juntam os trechos com espaço; JA e ZH, sem. */
  spaced: z.boolean().default(true),
  characters: z.array(characterSchema).min(2).max(4),
  lines: z.array(lineSchema).min(6),
  /** Aparece na lição depois deste nível (a cada 2 ou 3 níveis). */
  afterLevel: z.number().int().min(2).optional(),
});

const storyEntrySchema = storyBodySchema.extend({
  /** "unidade/lição", como em SEED_LESSONS. */
  lesson: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  position: z.number().int().min(1).default(1),
  afterLevel: z.number().int().min(2),
});

export const storyFileSchema = z.object({
  trackSlug: z.string().min(1),
  status: z.enum(['DRAFT', 'IN_REVIEW', 'PUBLISHED']).default('PUBLISHED'),
  stories: z.array(storyEntrySchema).min(1),
});

export type StoryBody = z.infer<typeof storyBodySchema>;
export type StoryLine = StoryBody['lines'][number];
export type StoryFile = z.infer<typeof storyFileSchema>;

export const spokenText = (chunks: { t: string }[], spaced = true): string =>
  chunks.map((c) => c.t).join(spaced ? ' ' : '');

/** Quantas respostas o roteiro pede: cada lacuna e cada pergunta contam uma. */
export function countInteractions(lines: StoryLine[]): number {
  return lines.reduce((sum, line) => {
    if (line.type === 'question') return sum + 1;
    return sum + line.chunks.filter((c) => c.options).length;
  }, 0);
}

/** Regras que o schema sozinho não cobre. Devolve a lista de problemas; vazia = roteiro válido. */
export function storyProblems(entry: { slug: string } & StoryBody): string[] {
  const problems: string[] = [];
  const speakers = new Set(entry.characters.map((c) => c.id));
  if (speakers.size !== entry.characters.length) problems.push('personagens com id repetido');

  entry.lines.forEach((line, index) => {
    const where = `${entry.slug} fala ${index + 1}`;
    if (line.type === 'question') {
      if (line.correct >= line.options.length) problems.push(`${where}: resposta certa fora das opções`);
      if (new Set(line.options).size !== line.options.length) problems.push(`${where}: opções repetidas`);
      return;
    }
    if (line.type === 'say' && !speakers.has(line.speaker)) {
      problems.push(`${where}: personagem "${line.speaker}" não existe`);
    }
    const gaps = line.chunks.filter((c) => c.options);
    if (gaps.length > 1) problems.push(`${where}: mais de uma lacuna na mesma fala`);
    for (const gap of gaps) {
      const options = gap.options as string[];
      if (!options.includes(gap.t.trim()) && !options.includes(gap.t)) {
        problems.push(`${where}: as opções não incluem a resposta "${gap.t}"`);
      }
      if (new Set(options).size !== options.length) problems.push(`${where}: opções repetidas na lacuna`);
    }
    const untranslated = line.chunks.filter((c) => /[A-Za-zÀ-ÿ぀-ヿ一-鿿]/.test(c.t) && !c.pt);
    if (untranslated.length > 0 && line.type === 'say' && untranslated.length === line.chunks.length) {
      problems.push(`${where}: nenhum trecho tem tradução ao toque`);
    }
  });

  if (countInteractions(entry.lines) < 3) problems.push(`${entry.slug}: poucas lacunas/perguntas (mínimo 3)`);
  return problems;
}
