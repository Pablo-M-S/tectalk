import { useCallback, useEffect } from 'react';
import { create } from 'zustand';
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

/** Tutoriais já vistos pela conta atual, compartilhados entre telas: dispensar um aqui libera o próximo da sequência lá. */
const useSeen = create<{ userId: string | null; seen: string[] | null }>(() => ({ userId: null, seen: null }));

/**
 * Controla se o tutorial de uma tela já foi visto neste aparelho pela conta atual.
 * Enquanto lê o que foi salvo, não mostra nada, para o pop-up não piscar.
 */
export function useTour(id: TourId): { visible: boolean; ready: boolean; dismiss: () => void } {
  const userId = useAuth((state) => state.user?.id);
  const seen = useSeen((state) => (state.userId === userId ? state.seen : null));

  useEffect(() => {
    if (!userId || useSeen.getState().userId === userId) return;
    useSeen.setState({ userId, seen: null });
    void readSeen(userId).then((list) => {
      if (useSeen.getState().userId === userId && useSeen.getState().seen === null) useSeen.setState({ seen: list });
    });
  }, [userId]);

  const dismiss = useCallback(() => {
    if (!userId) return;
    const current = useSeen.getState();
    const next = withSeen(current.userId === userId ? (current.seen ?? []) : [], id);
    useSeen.setState({ userId, seen: next });
    void readSeen(userId).then((saved) =>
      SecureStore.setItemAsync(tourKey(userId), JSON.stringify([...new Set([...saved, ...next])])).catch(() => {}),
    );
  }, [userId, id]);

  return { visible: seen !== null && !seen.includes(id), ready: seen !== null, dismiss };
}

/**
 * Verdadeiro enquanto a pessoa está nos tutoriais obrigatórios da primeira vez (das lições até o jogo).
 * Nesse período a navegação livre fica bloqueada. Quem já tinha visto o tutorial das lições antes desta
 * regra existir nunca entra nela. Enquanto o que foi salvo ainda é lido, conta como verdadeiro, para a
 * ajuda e a barra não piscarem.
 */
export function useGuided(): boolean {
  const userId = useAuth((state) => state.user?.id);
  const seen = useSeen((state) => (state.userId === userId ? state.seen : null));
  if (seen === null) return true;
  return !seen.includes('gameTour') && (seen.includes('guided') || !seen.includes('lessons'));
}
