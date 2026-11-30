import { useEffect } from 'react';
import { AppState } from 'react-native';
import { ApiError, request } from '@/api/client';
import { useAuth } from '@/auth/store';
import { pendingCount, pendingOps, removeOps } from '@/db/outbox';

const BATCH = 25;
const RETRY_MS = 45_000;

interface PushResponse {
  results: { id: string; status: 'ok' | 'duplicate' | 'rejected' }[];
}

let running: Promise<number> | null = null;

async function run(userId: string): Promise<number> {
  for (;;) {
    const ops = await pendingOps(userId, BATCH);
    if (ops.length === 0) return 0;

    const response = await request<PushResponse>('/v1/sync/push', {
      method: 'POST',
      body: { ops },
      timeoutMs: 60_000,
    });
    // Aplicada, repetida ou recusada: em qualquer caso o servidor já decidiu e não adianta reenviar.
    const done = new Set(response.results.map((r) => r.id));
    const settled = ops.filter((op) => done.has(op.id)).map((op) => op.id);
    if (settled.length === 0) return pendingCount(userId);
    await removeOps(settled);
  }
}

/**
 * Envia ao servidor, em ordem, o que foi feito sem rede. Devolve quantas operações continuam
 * pendentes. Sem conexão (ou com o servidor ainda acordando) a fila fica como está.
 */
export async function flushOutbox(): Promise<number> {
  const userId = useAuth.getState().user?.id;
  if (!userId) return 0;
  running ??= run(userId)
    .catch(async (error) => {
      if (error instanceof ApiError && error.status === 401) throw error;
      return pendingCount(userId);
    })
    .finally(() => {
      running = null;
    });
  return running;
}

/** Tenta de novo a cada poucos segundos enquanto houver pendências, e sempre que o app volta à tela. */
export function useOutboxSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const userId = useAuth.getState().user?.id;
      if (!userId) return;
      void pendingCount(userId)
        .then((n) => (n > 0 ? import('./progress-sync').then((m) => m.syncProgress()) : undefined))
        .catch(() => {});
    };
    const timer = setInterval(tick, RETRY_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [enabled]);
}
