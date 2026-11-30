import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { cue } from '@/lib/feedback';
import { BRAIN_STAGES, nodeState, type NodeState } from '@/game/brain';
import { useGameProgress } from '@/game/progress';
import { useTheme } from '@/theme/theme';

const BRAIN = require('../../assets/game/brain.png');
const RATIO = 96 / 80;
const CHIP = 44;
const CHIP_COLOR = '#1B2A5C';
const CHIP_EDGE = '#0E1738';
const LOAD_MS = 2000;

export default function BrainMap() {
  // Abre depois do personagem de carregamento; a vinheta revela o mapa.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), LOAD_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!open) return <LoadingState label="Abrindo o jogo…" />;
  return <BrainScreen />;
}

function BrainScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const completed = useGameProgress((state) => state.completed);
  const load = useGameProgress((state) => state.load);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 1800);
    return () => clearTimeout(timer);
  }, [message]);

  const stage = BRAIN_STAGES[0];
  const stageW = Math.min(width - 32, 460);
  const stageH = stageW * 0.86;
  const brainW = stageW * stage.scale;
  const brainH = brainW / RATIO;
  const brainX = (stageW - brainW) / 2;
  const brainY = (stageH - brainH) / 2;
  const at = (n: { x: number; y: number }) => ({ x: brainX + n.x * brainW, y: brainY + n.y * brainH });

  const states: NodeState[] = stage.nodes.map((n) => nodeState(n.id, completed));
  const currentIndex = states.findIndex((s) => s === 'current');

  const press = (index: number) => {
    const state = states[index];
    if (state === 'locked') {
      cue('wrong');
      setMessage('Conclua a fase anterior para liberar esta.');
      return;
    }
    cue('tap');
    router.push({ pathname: '/game/play', params: { node: String(stage.nodes[index].id) } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, alignItems: 'center', gap: 6 }}>
        <Text variant="label" tone="primary">Jogo</Text>
        <Text variant="title" style={{ textAlign: 'center' }}>Mapa da mente</Text>
        <Text tone="muted" style={{ textAlign: 'center' }}>
          {currentIndex >= 0 ? `Fase ${currentIndex + 1} de ${stage.nodes.length}` : 'Tudo concluído por aqui'}
        </Text>

        <View style={{ width: stageW, height: stageH, marginTop: 10 }}>
          <View
            style={{
              position: 'absolute',
              left: stageW * 0.06,
              top: stageH * 0.08,
              width: stageW * 0.88,
              height: stageH * 0.84,
              borderRadius: stageW,
              backgroundColor: theme.primarySoft,
              opacity: 0.55,
            }}
          />
          <Image source={BRAIN} fadeDuration={0} style={{ position: 'absolute', left: brainX, top: brainY, width: brainW, height: brainH }} />

          {stage.nodes.slice(1).map((node, i) => (
            <Path key={node.id} from={at(stage.nodes[i])} to={at(node)} solid={states[i] === 'done'} />
          ))}

          {stage.nodes.map((node, i) => {
            const p = at(node);
            return (
              <Chip
                key={node.id}
                n={i + 1}
                state={states[i]}
                x={p.x}
                y={p.y}
                flag={i === currentIndex}
                onPress={() => press(i)}
              />
            );
          })}
        </View>

        <Text variant="caption" tone="muted" style={{ textAlign: 'center', marginTop: 4 }}>
          Toque na ficha marcada com a bandeira para jogar.
        </Text>
        {message ? (
          <View style={{ marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.surfaceAlt }}>
            <Text variant="caption">{message}</Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Path({ from, to, solid }: { from: { x: number; y: number }; to: { x: number; y: number }; solid: boolean }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const steps = Math.max(2, Math.floor(length / 11));
  return (
    <>
      {Array.from({ length: steps - 1 }, (_, k) => {
        const t = (k + 1) / steps;
        return (
          <View
            key={k}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: from.x + dx * t - 3,
              top: from.y + dy * t - 3,
              width: 6,
              height: 6,
              backgroundColor: CHIP_COLOR,
              opacity: solid ? 0.95 : 0.55,
            }}
          />
        );
      })}
    </>
  );
}

function Chip({
  n,
  state,
  x,
  y,
  flag,
  onPress,
}: {
  n: number;
  state: NodeState;
  x: number;
  y: number;
  flag: boolean;
  onPress: () => void;
}) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Fase ${n}${state === 'locked' ? ', trancada' : ''}`}
        onPress={onPress}
        hitSlop={8}
        style={{
          position: 'absolute',
          left: x - CHIP / 2,
          top: y - CHIP / 2,
          width: CHIP,
          height: CHIP,
          borderRadius: CHIP / 2,
          backgroundColor: CHIP_COLOR,
          borderWidth: 4,
          borderColor: CHIP_EDGE,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: state === 'locked' ? 0.5 : 1,
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: CHIP - 14,
            height: CHIP - 14,
            borderRadius: (CHIP - 14) / 2,
            borderWidth: 2,
            borderColor: 'rgba(255,255,255,0.35)',
          }}
        />
        {state === 'locked' ? (
          <Ionicons name="lock-closed" size={16} color="#FFFFFF" />
        ) : state === 'done' ? (
          <Ionicons name="checkmark" size={20} color="#FFFFFF" />
        ) : (
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>{n}</Text>
        )}
      </Pressable>
      {flag ? <Flag x={x} y={y - CHIP / 2} /> : null}
    </>
  );
}

/** Bandeirinha fincada sobre a ficha da fase atual, feita de quadradinhos como o resto do jogo. */
function Flag({ x, y }: { x: number; y: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - 2, top: y - 30, width: 26, height: 32 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, width: 3, height: 32, backgroundColor: '#5A3A28' }} />
      <View style={{ position: 'absolute', left: 3, top: 1, width: 18, height: 6, backgroundColor: '#D97757' }} />
      <View style={{ position: 'absolute', left: 3, top: 7, width: 14, height: 6, backgroundColor: '#D97757' }} />
      <View style={{ position: 'absolute', left: 3, top: 13, width: 8, height: 3, backgroundColor: '#D97757' }} />
      <View style={{ position: 'absolute', left: 3, top: 1, width: 18, height: 2, backgroundColor: '#EA9378' }} />
    </View>
  );
}
