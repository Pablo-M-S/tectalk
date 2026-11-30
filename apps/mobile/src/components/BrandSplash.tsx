import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { cue } from '@/lib/feedback';
import { useTheme } from '@/theme/theme';

const SWAP_MS = 560;
const PRESS_MS = 150;
const HOLD_MS = 3000;
const LEAVE_MS = 2000;
const ease = Easing.bezier(0.3, 0, 0.2, 1);

let played = false;

/** A abertura do nome roda uma vez por vez que o app é aberto. */
export function brandSplashPlayed(): boolean {
  return played;
}

/**
 * Abertura com o nome do app. "Tec" começa de cabeça para baixo e "talk" em pé; as duas sílabas
 * trocam de lugar como teclas, uma desce enquanto a outra sobe, e no fim formam TecTalk. Com a palavra
 * formada, cada sílaba é "apertada" como uma tecla, uma de cada vez; o nome fica parado por 3 s e sai em 2 s.
 */
export function BrandSplash({ onDone }: { onDone: () => void }) {
  const theme = useTheme();
  const fade = useRef(new Animated.Value(0)).current;
  const tecTurn = useRef(new Animated.Value(1)).current;
  const talkTurn = useRef(new Animated.Value(0)).current;
  const tecLift = useRef(new Animated.Value(0)).current;
  const talkLift = useRef(new Animated.Value(0)).current;
  const tecPress = useRef(new Animated.Value(0)).current;
  const talkPress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const swap = (turn: Animated.Value, lift: Animated.Value, to: number, arc: number) =>
      Animated.parallel([
        Animated.timing(turn, { toValue: to, duration: SWAP_MS, easing: ease, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(lift, { toValue: arc, duration: SWAP_MS / 2, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(lift, { toValue: 0, duration: SWAP_MS / 2, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]),
      ]);

    const press = (value: Animated.Value) =>
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: PRESS_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: PRESS_MS, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]);

    const timers: ReturnType<typeof setTimeout>[] = [];
    // Cada troca e cada aperto soa como uma tecla: descendo e, em seguida, voltando.
    const click = (delay: number, up: number) => {
      timers.push(setTimeout(() => cue('keyDown'), delay));
      timers.push(setTimeout(() => cue('keyUp'), delay + up));
    };

    const intro = 260 + 380;
    const second = intro + SWAP_MS + 420;
    const typed = second + SWAP_MS + 300;
    click(intro, SWAP_MS * 0.55);
    click(second, SWAP_MS * 0.55);
    click(typed, PRESS_MS);
    click(typed + PRESS_MS * 2 + 120, PRESS_MS);

    const run = Animated.sequence([
      Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.delay(380),
      Animated.parallel([swap(tecTurn, tecLift, 0, -22), swap(talkTurn, talkLift, 1, 14)]),
      Animated.delay(420),
      swap(talkTurn, talkLift, 0, -22),
      Animated.delay(300),
      press(tecPress),
      Animated.delay(120),
      press(talkPress),
      Animated.delay(HOLD_MS),
      Animated.timing(fade, { toValue: 0, duration: LEAVE_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]);

    run.start(({ finished }) => {
      if (finished) {
        played = true;
        onDone();
      }
    });
    return () => {
      run.stop();
      timers.forEach(clearTimeout);
    };
  }, [fade, tecTurn, talkTurn, tecLift, talkLift, tecPress, talkPress, onDone]);

  const turned = (turn: Animated.Value) => turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const sink = (press: Animated.Value) => press.interpolate({ inputRange: [0, 1], outputRange: [0, 9] });
  const squeeze = (press: Animated.Value) => press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] });
  const word = { color: theme.primary, fontSize: 60, lineHeight: 72, fontWeight: '800' as const, letterSpacing: -1.5 };

  return (
    <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: theme.bg }]} accessibilityLabel="TecTalk">
      <Animated.View style={[styles.row, { opacity: fade }]}>
        <Animated.Text style={[word, { transform: [{ translateY: Animated.add(tecLift, sink(tecPress)) }, { rotate: turned(tecTurn) }, { scale: squeeze(tecPress) }] }]}>Tec</Animated.Text>
        <Animated.Text style={[word, { transform: [{ translateY: Animated.add(talkLift, sink(talkPress)) }, { rotate: turned(talkTurn) }, { scale: squeeze(talkPress) }] }]}>talk</Animated.Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
