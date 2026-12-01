import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { cue } from '@/lib/feedback';
import { useIris } from '@/lib/iris';
import { useScheme, useTheme } from '@/theme/theme';
import { Mascot, useMascots } from './Mascot';
import { useViewport } from '@/lib/viewport';

/** Raio do furinho com a vinheta fechada e espessura do anel que cobre o resto da tela. */
const HOLE = 4;
const BAND = 900;
const SIZE = (HOLE + BAND) * 2;
/** Terracota do tema claro; no escuro, preto. */
const SHADE = { light: '#D97757', dark: '#000000' } as const;
const CLOSE_SOUND = { load: 'irisClose', session: 'sessionClose', nav: 'navClose' } as const;
const OPEN_SOUND = { load: 'irisOpen', session: 'sessionOpen', nav: 'navOpen' } as const;
const CLOSE_MS = 1000;
const PAUSE_MS = 160;
const PAUSE_GO_MS = 320;
const OPEN_MS = 1000;

/**
 * Vinheta entre o carregamento e a tela seguinte. Um anel escuro, grande, com um furo no meio,
 * muda de escala: fechando, o furo encolhe sobre o personagem até ele sumir; abrindo, o furo
 * cresce e revela a tela que já está pronta por baixo.
 */
export function IrisTransition() {
  const phase = useIris((state) => state.phase);
  const backdrop = useIris((state) => state.backdrop);
  const toOpen = useIris((state) => state.toOpen);
  const finish = useIris((state) => state.finish);
  const theme = useTheme();
  const scheme = useScheme();
  const hasMascot = useMascots();
  const window = useViewport();
  // O tamanho real da área da vinheta (na web ela pode ser diferente da janela); começa pela janela.
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const width = area?.width ?? window.width;
  const height = area?.height ?? window.height;
  const scale = useRef(new Animated.Value(1)).current;
  const widest = (Math.hypot(width, height) / 2 + 16) / HOLE;
  const widestRef = useRef(widest);
  widestRef.current = widest;
  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setArea((current) => (current && current.width === w && current.height === h ? current : { width: w, height: h }));
  };

  useEffect(() => {
    if (phase === 'idle') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let animation: Animated.CompositeAnimation;

    if (phase === 'close') {
      scale.setValue(widestRef.current);
      {
        const { sound, kind } = useIris.getState();
        cue(sound ?? CLOSE_SOUND[kind]);
      }
      animation = Animated.timing(scale, {
        toValue: 1,
        duration: CLOSE_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      });
      animation.start(({ finished }) => {
        if (!finished) return;
        const covered = useIris.getState().onCovered;
        if (covered) useIris.setState({ onCovered: null });
        covered?.();
        // Quando há troca de tela, espera um pouco mais para a nova tela montar atrás da vinheta.
        timer = setTimeout(toOpen, covered ? PAUSE_GO_MS : PAUSE_MS);
      });
    } else {
      scale.setValue(1);
      {
        const { sound, kind } = useIris.getState();
        if (!sound) cue(OPEN_SOUND[kind]);
      }
      animation = Animated.timing(scale, {
        toValue: widestRef.current,
        duration: OPEN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
      animation.start(({ finished }) => {
        if (finished) finish();
      });
    }

    return () => {
      animation.stop();
      if (timer) clearTimeout(timer);
    };
  }, [phase, scale, toOpen, finish]);

  if (phase === 'idle') return null;

  // O personagem some um pouco antes de o furo se fechar de todo.
  const mascotOpacity = scale.interpolate({ inputRange: [1, 8, widest], outputRange: [0, 1, 1], extrapolate: 'clamp' });

  return (
    <View onLayout={onLayout} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents={phase === 'close' ? 'auto' : 'none'}>
      {phase === 'close' && backdrop ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }]}>
          <Animated.View style={{ opacity: mascotOpacity }}>
            {hasMascot ? <Mascot role="loading" height={220} halo /> : <ActivityIndicator size="large" color={theme.primary} />}
          </Animated.View>
        </View>
      ) : null}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (width - SIZE) / 2,
          top: (height - SIZE) / 2,
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          borderWidth: BAND,
          borderColor: SHADE[scheme],
          transform: [{ scale }],
        }}
      />
    </View>
  );
}
