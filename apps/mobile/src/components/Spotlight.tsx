import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import { useViewport } from '@/lib/viewport';
import type { Rect } from '@/lib/spotlight';
import { useTheme } from '@/theme/theme';

const DIM = '#000000B8';
/** Espessura do anel escuro que arredonda o buraco; é maior que qualquer folga entre o alvo e a borda da tela. */
const FRAME = 40;

interface Props {
  visible: boolean;
  /** Onde o alvo está na janela; sem isso nada aparece. */
  rect: Rect | null;
  /** Toque no alvo: executa a ação do próprio botão destacado. */
  onPressTarget: () => void;
  /** Cantos do buraco, iguais aos do elemento. */
  radius?: number;
  /** O recado fica acima ou abaixo do alvo. */
  placement: 'above' | 'below';
  children: ReactNode;
}

/**
 * Escurece a tela inteira e deixa só o alvo claro. O toque fora dele é engolido, então a única
 * saída é tocar no elemento apontado (ou, no recado, no botão que o tutorial oferece).
 */
export function Spotlight({ visible, rect, onPressTarget, radius = 20, placement, children }: Props) {
  const theme = useTheme();
  const { offsetX } = useViewport();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const glow = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (!visible) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, glow]);

  if (!visible || !rect) return null;

  const pad = 6;
  const hole = { x: rect.x - pad, y: rect.y - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const { width: W, height: H } = size;
  const swallow = () => {};

  return (
    <Modal visible transparent animationType="fade" onRequestClose={swallow} statusBarTranslucent>
      <View
        style={{ flex: 1 }}
        onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        {/* Quatro faixas escuras em volta do buraco, que engolem os toques. */}
        <Pressable onPress={swallow} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: Math.max(0, hole.y - FRAME), backgroundColor: DIM }} />
        <Pressable onPress={swallow} style={{ position: 'absolute', left: 0, right: 0, top: hole.y + hole.height + FRAME, bottom: 0, backgroundColor: DIM }} />
        <Pressable onPress={swallow} style={{ position: 'absolute', left: 0, width: Math.max(0, hole.x - FRAME), top: hole.y - FRAME, height: hole.height + FRAME * 2, backgroundColor: DIM }} />
        <Pressable onPress={swallow} style={{ position: 'absolute', left: hole.x + hole.width + FRAME, right: 0, top: hole.y - FRAME, height: hole.height + FRAME * 2, backgroundColor: DIM }} />
        {/* Moldura escura com borda grossa e cantos arredondados: o miolo vira um buraco redondo. */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: hole.x - FRAME,
            top: hole.y - FRAME,
            width: hole.width + FRAME * 2,
            height: hole.height + FRAME * 2,
            borderWidth: FRAME,
            borderColor: DIM,
            borderRadius: radius + FRAME,
          }}
        />
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: hole.x - 3,
            top: hole.y - 3,
            width: hole.width + 6,
            height: hole.height + 6,
            borderRadius: radius + 3,
            borderWidth: 3,
            borderColor: theme.primary,
            opacity: glow,
          }}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onPressTarget}
          style={{ position: 'absolute', left: hole.x, top: hole.y, width: hole.width, height: hole.height, borderRadius: radius }}
        />
        {H > 0 ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: 16 + offsetX,
              right: 16 + offsetX,
              ...(placement === 'above'
                ? { bottom: Math.max(0, H - hole.y + 14) }
                : { top: hole.y + hole.height + 14 }),
            }}
          >
            {children}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
