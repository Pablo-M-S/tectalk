import { request } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { useAuth } from '@/auth/store';
import { applyProgress } from '@/db/progress-store';
import { flushOutbox } from './outbox-sync';
import type { ProgressSnapshot } from './types';

let running: Promise<void> | null = null;

/** Faz as telas relerem o banco local depois que ele mudou. */
export function refreshLocalQueries(): void {
  for (const key of ['tracks', 'track', 'stats', 'due-count', 'story', 'notebook', 'dictionary', 'particles']) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

async function run(): Promise<void> {
  // O que foi feito sem rede sobe primeiro; enquanto algo estiver pendente, o progresso local
  // (que já inclui isso) não pode ser trocado pelo retrato do servidor.
  const pending = await flushOutbox();
  if (pending > 0) return;
  const snapshot = await request<ProgressSnapshot>('/v1/sync/progress');
  await applyProgress(snapshot, useAuth.getState().user?.id ?? '');
  refreshLocalQueries();
}

/** Envia o que está na fila e atualiza o progresso do aparelho com o do servidor. Chamadas simultâneas dividem a mesma execução. */
export function syncProgress(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}
