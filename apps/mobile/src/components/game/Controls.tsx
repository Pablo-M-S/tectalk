import { useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../Text';
import type { Dir } from '@/game/maps';

/** O que usamos da view para saber onde ela está na tela. */
interface Measurable {
  measure: (done: (x: number, y: number, w: number, h: number, pageX: number, pageY: number) => void) => void;
}

/**
 * Direcional em cruz. O dedo pode deslizar de um lado para o outro sem soltar,
 * e a direção vale enquanto ele estiver sobre aquele braço.
 */
export function DPad({ onDir, size = 148 }: { onDir: (dir: Dir | null) => void; size?: number }) {
  const [active, setActive] = useState<Dir | null>(null);
  const arm = size / 3;

  const pick = (x: number, y: number): Dir | null => {
    const vx = x - size / 2;
    const vy = y - size / 2;
    if (Math.max(Math.abs(vx), Math.abs(vy)) < arm * 0.35) return null;
    return Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
  };

  const update = (x: number, y: number) => {
    const dir = pick(x, y);
    setActive((prev) => (prev === dir ? prev : dir));
    onDir(dir);
  };

  // Posição do direcional na tela: o toque vem em coordenadas da tela, não do elemento tocado.
  const box = useRef<Measurable | null>(null);
  const left = useRef(0);
  const top = useRef(0);
  const last = useRef({ x: 0, y: 0 });
  const touching = useRef(false);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        touching.current = true;
        last.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
        box.current?.measure((_x: number, _y: number, _w: number, _h: number, pageX: number, pageY: number) => {
          left.current = pageX;
          top.current = pageY;
          if (touching.current) update(last.current.x - pageX, last.current.y - pageY);
        });
      },
      onPanResponderMove: (_event, gesture) => {
        last.current = { x: gesture.moveX, y: gesture.moveY };
        update(gesture.moveX - left.current, gesture.moveY - top.current);
      },
      onPanResponderRelease: () => stop(),
      onPanResponderTerminate: () => stop(),
    }),
  ).current;

  const stop = () => {
    touching.current = false;
    update(size / 2, size / 2);
  };

  const lit = (dir: Dir) => (active === dir ? '#D97757' : '#F4EBD6');
  const bar = { position: 'absolute' as const, backgroundColor: '#2B2733', borderWidth: 3, borderColor: '#0F0D14' };

  return (
    <View ref={box as never} collapsable={false} {...pan.panHandlers} accessibilityLabel="Direcional" style={{ width: size, height: size }}>
      <View pointerEvents="none" style={[bar, { left: 0, top: arm, width: size, height: arm, borderRadius: 10 }]} />
      <View pointerEvents="none" style={[bar, { left: arm, top: 0, width: arm, height: size, borderRadius: 10 }]} />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: arm + 3, top: arm + 3, width: arm - 6, height: arm - 6, backgroundColor: '#2B2733' }}
      />
      <View pointerEvents="none" style={{ position: 'absolute', left: arm + 11, top: arm + 11, width: arm - 22, height: arm - 22, borderRadius: arm, backgroundColor: '#1D1A24' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - 9, top: 6 }}><Ionicons name="caret-up" size={26} color={lit('up')} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: size / 2 - 9, bottom: 6 }}><Ionicons name="caret-down" size={26} color={lit('down')} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', left: 8, top: size / 2 - 13 }}><Ionicons name="caret-back" size={26} color={lit('left')} /></View>
      <View pointerEvents="none" style={{ position: 'absolute', right: 8, top: size / 2 - 13 }}><Ionicons name="caret-forward" size={26} color={lit('right')} /></View>
    </View>
  );
}

/** Botão redondo (A e B). Responde assim que o dedo encosta, como num controle de verdade. */
export function PadButton({
  label,
  color,
  size = 66,
  onDown,
  onUp,
}: {
  label: string;
  color: string;
  size?: number;
  onDown?: () => void;
  onUp?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Botão ${label}`}
      onPressIn={onDown}
      onPressOut={onUp}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        borderWidth: 3,
        borderColor: 'rgba(0,0,0,0.35)',
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.92 : 1 }],
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: '#FFFFFF', fontSize: size * 0.38, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

/** Gatilho no alto da tela (L1 e R1). */
export function Shoulder({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Botão ${label}`}
      onPressIn={onPress}
      style={({ pressed }) => ({
        minWidth: 64,
        height: 34,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: pressed ? 'rgba(217,119,87,0.9)' : 'rgba(255,255,255,0.14)',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.3)',
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <Text style={{ color: '#FFFFFF', fontWeight: '800', letterSpacing: 1 }}>{label}</Text>
    </Pressable>
  );
}
