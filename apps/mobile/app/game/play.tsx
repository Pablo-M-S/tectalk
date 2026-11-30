import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Joystick, PadButton, Shoulder } from '@/components/game/Controls';
import { LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { cue } from '@/lib/feedback';
import { DIR_VEC, SCENES, exitAt, facedBlock, isWalkable, type Block, type Dir, type SceneId } from '@/game/maps';

const PLAYER = require('../../assets/game/player.png');
const WALK_MS = 230;
const RUN_MS = 130;
const TYPE_MS = 26;
const FADE_MS = 220;
const LOAD_MS = 2200;
const FRAME_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };

interface Move {
  fc: number;
  fr: number;
  tc: number;
  tr: number;
  t0: number;
  dur: number;
}

export default function Play() {
  // O jogo abre depois do personagem de carregamento; a vinheta revela a cena.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), LOAD_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!open) return <LoadingState label="Abrindo o jogo…" />;
  return <Game />;
}

function Game() {
  const router = useRouter();
  const [sceneId, setSceneId] = useState<SceneId>('bedroom');
  const scene = SCENES[sceneId];
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [sprite, setSprite] = useState<{ dir: Dir; frame: number }>({ dir: SCENES.bedroom.spawn.facing, frame: 0 });
  const [dialog, setDialog] = useState<{ title: string; text: string } | null>(null);
  const [typed, setTyped] = useState(0);
  const [hints, setHints] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const tile = area.w && area.h ? Math.floor(Math.min(area.w / scene.cols, area.h / scene.rows)) : 0;
  const px = useRef(new Animated.Value(SCENES.bedroom.spawn.col)).current;
  const py = useRef(new Animated.Value(SCENES.bedroom.spawn.row)).current;
  const fade = useRef(new Animated.Value(0)).current;

  const input = useRef<Dir | null>(null);
  const running = useRef(false);
  const game = useRef({
    scene: SCENES.bedroom as (typeof SCENES)[SceneId],
    col: SCENES.bedroom.spawn.col,
    row: SCENES.bedroom.spawn.row,
    face: SCENES.bedroom.spawn.facing as Dir,
    move: null as Move | null,
    locked: false,
    dialogOpen: false,
    sprite: { dir: SCENES.bedroom.spawn.facing as Dir, frame: 0 },
  }).current;

  const showSprite = useCallback(
    (dir: Dir, frame: number) => {
      if (game.sprite.dir === dir && game.sprite.frame === frame) return;
      game.sprite = { dir, frame };
      setSprite({ dir, frame });
    },
    [game],
  );

  const enter = useCallback(
    (to: SceneId, arrive: { col: number; row: number; facing: Dir }) => {
      game.locked = true;
      cue('pair');
      Animated.timing(fade, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start(() => {
        game.scene = SCENES[to];
        game.col = arrive.col;
        game.row = arrive.row;
        game.face = arrive.facing;
        game.move = null;
        px.setValue(arrive.col);
        py.setValue(arrive.row);
        setSceneId(to);
        showSprite(arrive.facing, 0);
        Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => {
          game.locked = false;
        });
      });
    },
    [fade, game, px, py, showSprite],
  );

  // Laço do jogo: anda de quadrado em quadrado, no ritmo do analógico.
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (game.locked) return;

      if (!game.move && !game.dialogOpen && input.current) {
        const dir = input.current;
        game.face = dir;
        const [dc, dr] = DIR_VEC[dir];
        const tc = game.col + dc;
        const tr = game.row + dr;
        if (isWalkable(game.scene, tc, tr)) {
          game.move = { fc: game.col, fr: game.row, tc, tr, t0: now, dur: running.current ? RUN_MS : WALK_MS };
        } else {
          showSprite(dir, 0);
        }
      }

      const move = game.move;
      if (!move) return;
      const p = Math.min(1, (now - move.t0) / move.dur);
      px.setValue(move.fc + (move.tc - move.fc) * p);
      py.setValue(move.fr + (move.tr - move.fr) * p);
      if (p < 1) {
        showSprite(game.face, p < 0.5 ? 1 : 2);
        return;
      }
      game.col = move.tc;
      game.row = move.tr;
      game.move = null;
      showSprite(game.face, 0);
      const door = exitAt(game.scene, game.col, game.row);
      if (door) enter(door.to, door.arrive);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enter, game, px, py, showSprite]);

  // Texto do diálogo aparecendo letra por letra.
  useEffect(() => {
    if (!dialog) return;
    setTyped(0);
    const timer = setInterval(() => {
      setTyped((n) => {
        if (n >= dialog.text.length) {
          clearInterval(timer);
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [dialog]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(timer);
  }, [toast]);

  const closeDialog = () => {
    game.dialogOpen = false;
    setDialog(null);
  };

  const pressA = () => {
    if (game.locked) return;
    cue('tap');
    if (dialog) {
      if (typed < dialog.text.length) setTyped(dialog.text.length);
      else closeDialog();
      return;
    }
    if (game.move) return;
    const target: Block | undefined = facedBlock(game.scene, game.col, game.row, game.face);
    if (!target) return;
    game.dialogOpen = true;
    setDialog({ title: target.name, text: `${target.text}\n(Em breve: uma lição vai começar aqui.)` });
  };

  const pressB = (down: boolean) => {
    running.current = down;
    if (down && dialog) closeDialog();
  };

  const onArea = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ w: width, h: height });
  };

  const width = tile * scene.cols;
  const height = tile * scene.rows;
  const frameW = tile;
  const frameH = tile * 1.5;

  return (
    <View style={{ flex: 1, backgroundColor: '#17141D' }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 6 }}>
          <Shoulder label="L1" onPress={() => setHints((v) => !v)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sair do jogo"
            onPress={() => router.back()}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.10)' }}
          >
            <Ionicons name="close" size={16} color="#F4EBD6" />
            <Text style={{ color: '#F4EBD6', fontWeight: '700' }}>{scene.name}</Text>
          </Pressable>
          <Shoulder label="R1" onPress={() => setToast('Mochila: em breve')} />
        </View>

        <View onLayout={onArea} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {tile > 0 ? (
            <View style={{ width, height, overflow: 'hidden', borderRadius: 6 }}>
              <Image source={scene.image} style={{ width, height }} resizeMode="stretch" fadeDuration={0} />

              {hints
                ? scene.blocks.map((b) => (
                    <View
                      key={b.id}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: (b.col + b.w / 2) * tile - 9,
                        top: b.row * tile - 4,
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: '#E8C468',
                        borderWidth: 2,
                        borderColor: '#3A2A30',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 11, lineHeight: 14, fontWeight: '800', color: '#3A2A30' }}>!</Text>
                    </View>
                  ))
                : null}

              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: frameW,
                  height: frameH,
                  overflow: 'hidden',
                  transform: [
                    { translateX: Animated.multiply(px, tile) },
                    { translateY: Animated.subtract(Animated.multiply(py, tile), tile * 0.5) },
                  ],
                }}
              >
                <Image
                  source={PLAYER}
                  fadeDuration={0}
                  resizeMode="stretch"
                  style={{
                    position: 'absolute',
                    width: frameW * 3,
                    height: frameH * 4,
                    left: -sprite.frame * frameW,
                    top: -FRAME_ROW[sprite.dir] * frameH,
                  }}
                />
              </Animated.View>

              {dialog ? (
                <Pressable
                  onPress={pressA}
                  style={{
                    position: 'absolute',
                    left: 8,
                    right: 8,
                    bottom: 8,
                    padding: 12,
                    minHeight: 84,
                    borderRadius: 10,
                    backgroundColor: '#FFFCF5',
                    borderWidth: 4,
                    borderColor: '#3A2A30',
                  }}
                >
                  <Text style={{ color: '#B0502B', fontWeight: '800', marginBottom: 4 }}>{dialog.title}</Text>
                  <Text style={{ color: '#3A2A30', fontSize: 15, lineHeight: 21 }}>{dialog.text.slice(0, typed)}</Text>
                  {typed >= dialog.text.length ? (
                    <Ionicons name="caret-down" size={16} color="#D97757" style={{ position: 'absolute', right: 10, bottom: 6 }} />
                  ) : null}
                </Pressable>
              ) : null}

              <Animated.View
                pointerEvents="none"
                style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#000000', opacity: fade }}
              />
            </View>
          ) : null}
          {toast ? (
            <View style={{ position: 'absolute', top: 8, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.7)' }}>
              <Text style={{ color: '#F4EBD6', fontWeight: '600' }}>{toast}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 14 }}>
          <Joystick onDir={(dir) => (input.current = dir)} />
          <View style={{ width: 150, height: 120 }}>
            <View style={{ position: 'absolute', right: 0, top: 0 }}>
              <PadButton label="A" color="#D97757" size={72} onDown={pressA} />
            </View>
            <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
              <PadButton label="B" color="#3F7CAC" size={60} onDown={() => pressB(true)} onUp={() => pressB(false)} />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
