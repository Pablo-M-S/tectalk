import { Platform } from 'react-native';
import { create } from 'zustand';

/** Navegadores só liberam áudio depois de um toque; no celular não existe essa trava. */
export const useAudioGate = create<{ unlocked: boolean; unlock: () => void }>((set) => ({
  unlocked: Platform.OS !== 'web',
  unlock: () => set({ unlocked: true }),
}));
