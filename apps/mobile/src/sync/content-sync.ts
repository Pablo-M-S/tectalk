import { AppState } from 'react-native';
import { useEffect } from 'react';
import { ApiError, request } from '@/api/client';
import { useAuth } from '@/auth/store';
import { applyPack, localVersions } from '@/db/content-store';
import { CONTENT_COMPLETE, setMeta } from '@/db/meta';
import { invalidateViews } from '@/engine/local-session';
import { planDownloads } from './plan';
import { refreshLocalQueries, syncProgress } from './progress-sync';
import type { Manifest, TrackPack } from './types';

const MIN_GAP_MS = 10 * 60_000;

let running: Promise<number> | null = null;

async function run(): Promise<number> {
  const manifest = await request<Manifest>('/v1/sync/manifest');
  const local = await localVersions();
  const preferred = useAuth.getState().user?.targetLanguage;

  let downloaded = 0;
  for (const item of planDownloads(manifest.tracks, local, preferred)) {
    try {
      const pack = await request<TrackPack>(`/v1/sync/tracks/${item.slug}`, { timeoutMs: 120_000 });
      await applyPack(pack);
      downloaded++;
    } catch (error) {
      // Sem rede (status 0) não adianta insistir nas próximas; qualquer outro erro só pula esta trilha.
      if (error instanceof ApiError && error.status === 0) break;
    }
  }
  if (downloaded > 0) invalidateViews();
  const after = await localVersions();
  if (manifest.tracks.every((track) => after[track.slug] === track.version)) {
    await setMeta(CONTENT_COMPLETE, '1');
    refreshLocalQueries();
  } else if (downloaded > 0) {
    refreshLocalQueries();
  }
  return downloaded;
}

/** Baixa as trilhas novas ou alteradas. Chamadas simultâneas dividem a mesma execução. */
export function syncContent(): Promise<number> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

/**
 * Mantém o conteúdo do aparelho em dia, sem aparecer para o usuário: roda ao entrar na conta
 * e sempre que o app volta ao primeiro plano (no máximo uma vez a cada 10 minutos).
 */
export function useContentSync(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    const start = () => {
      const now = Date.now();
      if (now - last < MIN_GAP_MS) return;
      last = now;
      // O progresso é leve e deixa as telas corretas logo; o conteúdo pode demorar mais.
      syncProgress()
        .catch(() => {})
        .then(() => syncContent())
        .catch(() => {
          last = 0;
        });
    };
    start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
    });
    return () => subscription.remove();
  }, [enabled]);
}
