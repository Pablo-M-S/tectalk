import { request } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { applyProgress } from '@/db/progress-store';
import type { ProgressSnapshot } from './types';

let running: Promise<void> | null = null;

/** Faz as telas relerem o banco local depois que ele mudou. */
export function refreshLocalQueries(): void {
  for (const key of ['tracks', 'track', 'stats', 'due-count', 'story']) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

async function run(): Promise<void> {
  const snapshot = await request<ProgressSnapshot>('/v1/sync/progress');
  await applyProgress(snapshot);
  refreshLocalQueries();
}

/** Atualiza o progresso do aparelho com o do servidor. Chamadas simultâneas dividem a mesma execução. */
export function syncProgress(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}
