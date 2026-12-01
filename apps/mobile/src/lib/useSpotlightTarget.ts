import { useEffect, useState, type RefObject } from 'react';
import { Dimensions, type ScrollView, type View } from 'react-native';
import { measureInWindow, type Rect } from './spotlight';

/**
 * Enquanto `active`, traz o elemento para uma posição confortável da lista (se ela rola) e devolve onde
 * ele está na janela. Sem `active`, devolve nulo.
 */
export function useSpotlightTarget(
  active: boolean,
  target: RefObject<View | null>,
  scroll?: RefObject<ScrollView | null>,
  scrollY?: RefObject<number>,
): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null);

  useEffect(() => {
    if (!active) {
      setRect(null);
      return;
    }
    let live = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    void (async () => {
      let found = await measureInWindow(target.current);
      if (!live) return;
      const height = Dimensions.get('window').height;
      if (found && scroll?.current && scrollY && (found.y < height * 0.14 || found.y > height * 0.5)) {
        scroll.current.scrollTo({ y: Math.max(0, scrollY.current + found.y - height * 0.3), animated: true });
        await new Promise<void>((resolve) => timers.push(setTimeout(resolve, 500)));
        if (!live) return;
        found = await measureInWindow(target.current);
      }
      if (live && found) setRect(found);
    })();
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
  }, [active, target, scroll, scrollY]);

  return rect;
}
