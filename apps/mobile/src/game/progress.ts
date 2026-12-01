import * as SecureStore from '@/lib/secure-store';
import { create } from 'zustand';

const KEY = 'tectalk.game';

interface GameProgress {
  completed: number[];
  ready: boolean;
  load: () => Promise<void>;
  complete: (node: number) => void;
}

export const useGameProgress = create<GameProgress>((set, get) => ({
  completed: [],
  ready: false,
  load: async () => {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const completed = Array.isArray(parsed) ? parsed.filter((n): n is number => Number.isInteger(n)) : [];
      set({ completed, ready: true });
    } catch {
      set({ ready: true });
    }
  },
  complete: (node) => {
    if (get().completed.includes(node)) return;
    const completed = [...get().completed, node].sort((a, b) => a - b);
    set({ completed });
    SecureStore.setItemAsync(KEY, JSON.stringify(completed)).catch(() => {});
  },
}));
