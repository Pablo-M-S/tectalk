import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Image, Pressable, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useGameKeys } from '@/lib/game-keys';
import { DPad, PadButton, Shoulder } from '@/components/game/Controls';
import { Text } from '@/components/Text';
import { cue } from '@/lib/feedback';
import { playMusic, stopMusic } from '@/lib/music';
import {
  DIR_VEC,
  SCENES,
  canStand,
  exitAt,
  moveWithSlide,
  thingAhead,
  type Dir,
  type Exit,
  type SceneId,
  type Thing,
} from '@/game/maps';

const PLAYER = require('../../assets/game/player.png');
/** Tamanho de um quadro da personagem, em pixels do sprite, e quantos pixels do cenário cada um vale. */
const FRAME_W = 26;
const FRAME_H = 37;
const SPRITE_PX = 3.9;
/** Linhas vazias abaixo dos pés (sombra e contorno) no quadro do sprite. */
const FOOT_PAD = 4;
const WALK_SPEED = 190; // pixels do cenário por segundo
const RUN_SPEED = 310;
const STEP_MS = 140;
const STEP_CYCLE = [1, 0, 2, 0];
const TYPE_MS = 26;
const FADE_MS = 220;
const ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };
/** Ajuda a contornar quinas: se o caminho está bloqueado, desliza para o lado até 24 px. */
const NUDGES = [8, 16, 24];

export default function Game() {
  const router = useRouter();
  const [sceneId, setSceneId] = useState<SceneId>('bedroom');
  const scene = SCENES[sceneId];
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [sprite, setSprite] = useState<{ dir: Dir; frame: number }>({ dir: SCENES.bedroom.spawn.facing, frame: 0 });
  const [dialog, setDialog] = useState<{ title: string; text: string } | null>(null);
  const [typed, setTyped] = useState(0);
  const [hints, setHints] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  // A música do jogo já abre tocando; ao sair, a do mapa volta sozinha.
  useFocusEffect(
    useCallback(() => {
      playMusic('play');
      return () => stopMusic('play');
    }, []),
  );

  // Fecha o jogo pelo botão de voltar do Android só depois de pausar.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setPaused((p) => !p);
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  // Quanto vale um pixel do cenário na tela: a altura do cenário preenche a área, sem passar do tamanho confortável.
  const k = area.h ? Math.min(Math.max(area.h / SCENES.bedroom.height, 0.4), 0.6) : 0;
  const scaleRef = useRef(k);
  scaleRef.current = k;

  const px = useRef(new Animated.Value(0)).current;
  const py = useRef(new Animated.Value(0)).current;
  const camX = useRef(new Animated.Value(0)).current;
  const camY = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  const input = useRef<Dir | null>(null);
  const running = useRef(false);
  const areaRef = useRef(area);
  areaRef.current = area;
  const game = useRef({
    scene: SCENES.bedroom as (typeof SCENES)[SceneId],
    x: SCENES.bedroom.spawn.x,
    y: SCENES.bedroom.spawn.y,
    face: SCENES.bedroom.spawn.facing as Dir,
    locked: false,
    dialogOpen: false,
    paused: false,
    sprite: { dir: SCENES.bedroom.spawn.facing as Dir, frame: 0 },
    walkedMs: 0,
  }).current;
  game.paused = paused;

  const showSprite = useCallback(
    (dir: Dir, frame: number) => {
      if (game.sprite.dir === dir && game.sprite.frame === frame) return;
      game.sprite = { dir, frame };
      setSprite({ dir, frame });
    },
    [game],
  );

  /** Posiciona a personagem e a câmera para o ponto atual. */
  const place = useCallback(() => {
    const s = scaleRef.current;
    const { w, h } = areaRef.current;
    if (!s || !w) return;
    const sceneW = game.scene.width * s;
    const sceneH = game.scene.height * s;
    const frameW = FRAME_W * SPRITE_PX * s;
    const frameH = FRAME_H * SPRITE_PX * s;
    px.setValue(game.x * s - frameW / 2);
    py.setValue(game.y * s - frameH + FOOT_PAD * SPRITE_PX * s);
    const cx = sceneW <= w ? -(w - sceneW) / 2 : Math.min(Math.max(game.x * s - w / 2, 0), sceneW - w);
    const cy = sceneH <= h ? -(h - sceneH) / 2 : Math.min(Math.max(game.y * s - h / 2, 0), sceneH - h);
    camX.setValue(-cx);
    camY.setValue(-cy);
  }, [camX, camY, game, px, py]);

  useEffect(() => {
    place();
  }, [k, area.w, area.h, place]);

  const enter = useCallback(
    (exit: Exit) => {
      game.locked = true;
      cue('pair');
      Animated.timing(fade, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start(() => {
        game.scene = SCENES[exit.to];
        game.x = exit.arrive.x;
        game.y = exit.arrive.y;
        game.face = exit.arrive.facing;
        place();
        setSceneId(exit.to);
        showSprite(exit.arrive.facing, 0);
        Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => {
          game.locked = false;
        });
      });
    },
    [fade, game, place, showSprite],
  );

  // Laço do jogo: anda de forma contínua, no ritmo do direcional.
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (game.locked || game.paused || game.dialogOpen) return;

      const dir = input.current;
      if (!dir) {
        game.walkedMs = 0;
        showSprite(game.face, 0);
        return;
      }
      game.face = dir;
      const [vx, vy] = DIR_VEC[dir];
      const dist = (running.current ? RUN_SPEED : WALK_SPEED) * dt;
      const before = { x: game.x, y: game.y };
      let next = moveWithSlide(game.scene, game.x, game.y, vx * dist, vy * dist);
      if (next.x === before.x && next.y === before.y) {
        for (const nudge of NUDGES) {
          let done = false;
          for (const sign of [-1, 1]) {
            const ox = vy !== 0 ? sign * nudge : 0;
            const oy = vx !== 0 ? sign * nudge : 0;
            if (canStand(game.scene, game.x + vx * dist + ox, game.y + vy * dist + oy)) {
              next = moveWithSlide(game.scene, game.x, game.y, sign * Math.min(dist, nudge) * (vy !== 0 ? 1 : 0), sign * Math.min(dist, nudge) * (vx !== 0 ? 1 : 0));
              done = true;
              break;
            }
          }
          if (done) break;
        }
      }
      const moved = next.x !== before.x || next.y !== before.y;
      game.x = next.x;
      game.y = next.y;
      if (moved) {
        game.walkedMs += dt * 1000;
        showSprite(dir, STEP_CYCLE[Math.floor(game.walkedMs / STEP_MS) % STEP_CYCLE.length]);
        place();
        const door = exitAt(game.scene, game.x, game.y);
        if (door) enter(door);
      } else {
        showSprite(dir, 0);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enter, game, place, showSprite]);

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
    if (game.locked || game.paused) return;
    cue('tap');
    if (dialog) {
      if (typed < dialog.text.length) setTyped(dialog.text.length);
      else closeDialog();
      return;
    }
    const target: Thing | undefined = thingAhead(game.scene, game.x, game.y, game.face);
    if (!target) return;
    game.dialogOpen = true;
    setDialog({ title: target.name, text: `${target.text}\n(Em breve: uma lição vai começar aqui.)` });
  };

  const pressB = (down: boolean) => {
    running.current = down;
    if (down && dialog) closeDialog();
  };

  const pause = () => {
    input.current = null;
    running.current = false;
    cue('tap');
    setPaused(true);
  };

  useGameKeys({
    onDir: (dir) => (input.current = dir),
    onA: pressA,
    onB: pressB,
    onL1: () => setHints((v) => !v),
    onR1: () => setToast('Mochila: em breve'),
    onPause: () => {
      if (!paused) pause();
    },
  });

  const onArea = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ w: width, h: height });
  };

  const sceneW = scene.width * k;
  const sceneH = scene.height * k;
  const frameW = FRAME_W * SPRITE_PX * k;
  const frameH = FRAME_H * SPRITE_PX * k;

  return (
    <View style={{ flex: 1, backgroundColor: '#17141D' }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 6, paddingBottom: 6 }}>
          <Shoulder label="L1" onPress={() => setHints((v) => !v)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Pausar o jogo"
            onPress={pause}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.12)' }}
          >
            <Ionicons name="pause" size={16} color="#F4EBD6" />
            <Text style={{ color: '#F4EBD6', fontWeight: '700' }}>{scene.name}</Text>
          </Pressable>
          <Shoulder label="R1" onPress={() => setToast('Mochila: em breve')} />
        </View>

        <View onLayout={onArea} style={{ flex: 1, overflow: 'hidden', backgroundColor: '#000000' }}>
          {k > 0 ? (
            <Animated.View
              style={{ position: 'absolute', left: 0, top: 0, width: sceneW, height: sceneH, transform: [{ translateX: camX }, { translateY: camY }] }}
            >
              <Image source={scene.image} style={{ width: sceneW, height: sceneH }} resizeMode="stretch" fadeDuration={0} />

              {hints
                ? scene.things.map((t) => (
                    <View
                      key={t.id}
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        left: ((t.rect.x0 + t.rect.x1) / 2) * k - 10,
                        top: t.rect.y0 * k - 6,
                        width: 20,
                        height: 20,
                        borderRadius: 10,
                        backgroundColor: '#E8C468',
                        borderWidth: 2,
                        borderColor: '#3A2A30',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 12, lineHeight: 15, fontWeight: '800', color: '#3A2A30' }}>!</Text>
                    </View>
                  ))
                : null}

              <Animated.View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: frameW,
                  height: frameH,
                  overflow: 'hidden',
                  transform: [{ translateX: px }, { translateY: py }],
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
                    top: -ROW[sprite.dir] * frameH,
                  }}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {dialog ? (
            <Pressable
              onPress={pressA}
              style={{
                position: 'absolute',
                left: 10,
                right: 10,
                bottom: 10,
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

          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#000000', opacity: fade }} />

          {toast ? (
            <View style={{ position: 'absolute', top: 8, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.7)' }}>
              <Text style={{ color: '#F4EBD6', fontWeight: '600' }}>{toast}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 10, paddingBottom: 14 }}>
          <DPad onDir={(dir) => (input.current = dir)} />
          <View style={{ width: 150, height: 120 }}>
            <View style={{ position: 'absolute', right: 0, top: 0 }}>
              <PadButton label="A" color="#D97757" size={72} onDown={pressA} />
            </View>
            <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
              <PadButton label="B" color="#3F7CAC" size={60} onDown={() => pressB(true)} onUp={() => pressB(false)} />
            </View>
          </View>
        </View>

        {paused ? (
          <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,8,14,0.78)', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
            <View style={{ width: '100%', maxWidth: 320, padding: 20, gap: 12, borderRadius: 14, backgroundColor: '#FFFCF5', borderWidth: 4, borderColor: '#3A2A30' }}>
              <Text style={{ color: '#B0502B', fontWeight: '800', fontSize: 22, textAlign: 'center', letterSpacing: 2 }}>PAUSADO</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  cue('tap');
                  setPaused(false);
                }}
                style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 10, backgroundColor: '#D97757', alignItems: 'center', opacity: pressed ? 0.85 : 1 })}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>Continuar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  cue('tap');
                  router.back();
                }}
                style={({ pressed }) => ({ paddingVertical: 14, borderRadius: 10, borderWidth: 3, borderColor: '#3A2A30', alignItems: 'center', opacity: pressed ? 0.85 : 1 })}
              >
                <Text style={{ color: '#3A2A30', fontWeight: '800', fontSize: 16 }}>Sair</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
