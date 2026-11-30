import type { CompleteResponse, ExerciseResult, NotebookState, NotebookTouchResult, ParticleState, ReviewResponse, Stats, StoryCompleteResponse } from '@/api/types';
import { useAuth } from '@/auth/store';
import {
  completeLevelLocal,
  completeStoryLocal,
  LocalRuleError,
  markWordLocal,
  masterNotebookLocal,
  memorizeParticleLocal,
  practiceParticlesLocal,
  submitReviewLocal,
  touchNotebookLocal,
} from '@/db/local-writes';
import { newId } from '@/lib/id';
import type { QueuedOp } from './ops';
import { refreshLocalQueries, syncProgress } from './progress-sync';

/**
 * Registra a atividade no aparelho e na fila de envio, e devolve o resultado na hora, com ou sem rede.
 * Devolve `null` quando o aparelho ainda não tem o conteúdo ou o progresso; aí o chamador usa a API.
 */
async function record<T, B>(
  body: B,
  write: (userId: string, op: QueuedOp & B, timeZone: string) => Promise<T | null>,
): Promise<T | null> {
  const user = useAuth.getState().user;
  if (!user) return null;
  const op = { ...body, id: newId(), at: new Date().toISOString() } as QueuedOp & B;

  let value: T | null;
  try {
    value = await write(user.id, op, user.timezone);
  } catch (error) {
    if (error instanceof LocalRuleError) throw error;
    return null;
  }
  if (value !== null) {
    refreshLocalQueries();
    // Envia já, se houver rede; senão a fila espera e o app tenta de novo sozinho.
    void syncProgress().catch(() => {});
  }
  return value;
}

export const recordLevel = (levelId: string, results: ExerciseResult[]): Promise<CompleteResponse | null> =>
  record({ kind: 'level' as const, levelId, results }, completeLevelLocal);

export const recordReview = (slug: string, results: ExerciseResult[]): Promise<ReviewResponse | null> =>
  record({ kind: 'review' as const, slug, results }, submitReviewLocal);

export const recordStory = (storyId: string, correct: number): Promise<StoryCompleteResponse | null> =>
  record({ kind: 'story' as const, storyId, correct }, completeStoryLocal);

export const recordNotebookTouch = (slug: string, termId: string, answer: string): Promise<NotebookTouchResult | null> =>
  record({ kind: 'notebook_touch' as const, slug, termId, answer }, touchNotebookLocal);

export const recordNotebookMaster = (slug: string, termId: string): Promise<NotebookState | null> =>
  record({ kind: 'notebook_master' as const, slug, termId }, masterNotebookLocal);

export const recordMark = (
  slug: string,
  termId: string,
  memorized: boolean,
): Promise<{ termId: string; memorized: boolean; total: number } | null> =>
  record({ kind: 'mark' as const, slug, termId, memorized }, (userId, op) => markWordLocal(userId, op));

export const recordParticleMemorize = (termId: string): Promise<ParticleState | null> =>
  record({ kind: 'particle_memorize' as const, termId }, (userId, op) => memorizeParticleLocal(userId, op));

export const recordParticlePractice = (
  correct: number,
  total: number,
): Promise<{ correct: number; total: number; xpEarned: number; stats: Stats } | null> =>
  record({ kind: 'particle_practice' as const, correct, total }, practiceParticlesLocal);
