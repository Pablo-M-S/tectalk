import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { Dir } from '@/game/maps';

interface Handlers {
  onDir: (dir: Dir | null) => void;
  onA: () => void;
  onB: (down: boolean) => void;
  onL1: () => void;
  onR1: () => void;
  onPause: () => void;
}

const KEYS: Record<string, Dir> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  W: 'up', S: 'down', A: 'left', D: 'right',
};

/**
 * Controles do jogo no computador: setas ou WASD andam, botão esquerdo do mouse é o A,
 * botão direito é o B (segurar corre), Q e E fazem L1 e R1, Esc pausa.
 */
export function useGameKeys(handlers: Handlers): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const held: Dir[] = [];
    const push = () => ref.current.onDir(held.length ? held[held.length - 1] : null);
    const overControl = (e: Event) => {
      const el = e.target as HTMLElement | null;
      return Boolean(el?.closest?.('[role="button"], [role="switch"], input, textarea'));
    };

    const down = (e: KeyboardEvent) => {
      const dir = KEYS[e.key];
      if (dir) {
        e.preventDefault();
        if (!held.includes(dir)) held.push(dir);
        push();
      } else if (e.key === 'q' || e.key === 'Q') ref.current.onL1();
      else if (e.key === 'e' || e.key === 'E') ref.current.onR1();
      else if (e.key === 'Escape') ref.current.onPause();
    };
    const up = (e: KeyboardEvent) => {
      const dir = KEYS[e.key];
      if (!dir) return;
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      push();
    };
    const mouseDown = (e: MouseEvent) => {
      if (overControl(e)) return;
      if (e.button === 0) ref.current.onA();
      else if (e.button === 2) ref.current.onB(true);
    };
    const mouseUp = (e: MouseEvent) => {
      if (e.button === 2) ref.current.onB(false);
    };
    const menu = (e: Event) => e.preventDefault();
    const blur = () => {
      held.length = 0;
      push();
      ref.current.onB(false);
    };

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousedown', mouseDown);
    window.addEventListener('mouseup', mouseUp);
    window.addEventListener('contextmenu', menu);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousedown', mouseDown);
      window.removeEventListener('mouseup', mouseUp);
      window.removeEventListener('contextmenu', menu);
      window.removeEventListener('blur', blur);
      ref.current.onDir(null);
      ref.current.onB(false);
    };
  }, []);
}
