import { useCallback, useEffect, useState } from 'react';
import * as SecureStore from '@/lib/secure-store';
import { useAuth } from '@/auth/store';
import { parseSeen, tourKey, withSeen, type TourId } from './tour-seen';

async function readSeen(userId: string): Promise<string[]> {
  try {
    return parseSeen(await SecureStore.getItemAsync(tourKey(userId)));
  } catch {
    return [];
  }
}

/**
 * Controla se o tutorial de uma tela já foi visto neste aparelho pela conta atual.
 * Enquanto lê o que foi salvo, não mostra nada, para o pop-up não piscar.
 */
export function useTour(id: TourId): { visible: boolean; ready: boolean; dismiss: () => void } {
  const userId = useAuth((state) => state.user?.id);
  const [state, setState] = useState<'loading' | 'show' | 'hidden'>('loading');

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void readSeen(userId).then((seen) => {
      if (live) setState(seen.includes(id) ? 'hidden' : 'show');
    });
    return () => {
      live = false;
    };
  }, [userId, id]);

  const dismiss = useCallback(() => {
    setState('hidden');
    if (!userId) return;
    void readSeen(userId).then((seen) => SecureStore.setItemAsync(tourKey(userId), JSON.stringify(withSeen(seen, id))).catch(() => {}));
  }, [userId, id]);

  return { visible: state === 'show', ready: state !== 'loading', dismiss };
}
