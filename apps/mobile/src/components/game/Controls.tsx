import { useRef } from 'react';
import { Animated, PanResponder, Pressable, View } from 'react-native';
import { Text } from '../Text';
import type { Dir } from '@/game/maps';

const DEAD_ZONE = 0.28;

/** Analógico na tela. Entrega a direção dominante, ou nada quando o dedo está perto do centro. */
export function Joystick({ onDir, size = 136 }: { onDir: (dir: Dir | null) => void; size?: number }) {
  const knob = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const origin = useRef({ x: 0, y: 0 });
  const radius = size / 2;
  const reach = radius * 0.62;

  const move = (x: number, y: number) => {
    const vx = x - radius;
    const vy = y - radius;
    const dist = Math.hypot(vx, vy);
    const k = dist > reach ? reach / dist : 1;
    knob.setValue({ x: vx * k, y: vy * k });
    if (dist < radius * DEAD_ZONE) return onDir(null);
    onDir(Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up');
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        origin.current = { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY };
        move(origin.current.x, origin.current.y);
      },
      onPanResponderMove: (_event, gesture) => move(origin.current.x + gesture.dx, origin.current.y + gesture.dy),
      onPanResponderRelease: () => release(),
      onPanResponderTerminate: () => release(),
    }),
  ).current;

  const release = () => {
    onDir(null);
    Animated.spring(knob, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 6 }).start();
  };

  return (
    <View
      {...pan.panHandlers}
      accessibilityLabel="Analógico"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: 'rgba(255,255,255,0.10)',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.28)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {(['up', 'down', 'left', 'right'] as const).map((dir) => (
        <View
          key={dir}
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: 'rgba(255,255,255,0.35)',
            top: dir === 'up' ? 10 : dir === 'down' ? size - 18 : size / 2 - 4,
            left: dir === 'left' ? 10 : dir === 'right' ? size - 18 : size / 2 - 4,
          }}
        />
      ))}
      <Animated.View
        pointerEvents="none"
        style={{
          width: size * 0.42,
          height: size * 0.42,
          borderRadius: size * 0.21,
          backgroundColor: '#F4EBD6',
          borderWidth: 3,
          borderColor: '#D97757',
          transform: knob.getTranslateTransform(),
        }}
      />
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
