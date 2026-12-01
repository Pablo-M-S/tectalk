import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useSound } from './sounds';

const TRACKS = {
  map: require('../../assets/music/map.wav'),
  play: require('../../assets/music/play.wav'),
} as const;

export type TrackName = keyof typeof TRACKS;

const VOLUME = 0.5;
const FADE_STEPS = 10;
const FADE_STEP_MS = 60;

let current: { name: TrackName; player: AudioPlayer } | null = null;

function fade(player: AudioPlayer, to: number, done?: () => void): void {
  const from = player.volume;
  let step = 0;
  const timer = setInterval(() => {
    step += 1;
    try {
      player.volume = from + ((to - from) * step) / FADE_STEPS;
    } catch {
      clearInterval(timer);
      return;
    }
    if (step >= FADE_STEPS) {
      clearInterval(timer);
      done?.();
    }
  }, FADE_STEP_MS);
}

function release(player: AudioPlayer): void {
  try {
    player.pause();
    player.remove();
  } catch {
    // já liberado
  }
}

/** Toca a música em loop com entrada suave. A que estava tocando sai suavemente. */
export function playMusic(name: TrackName): void {
  if (current?.name === name) return;
  const old = current;
  current = null;
  if (old) fade(old.player, 0, () => release(old.player));
  try {
    const player = createAudioPlayer(TRACKS[name]);
    player.loop = true;
    player.volume = 0;
    current = { name, player };
    if (useSound.getState().enabled) player.play();
    fade(player, VOLUME);
  } catch {
    // sem áudio, o jogo segue em silêncio
  }
}

/** Para a música só se ainda for a `name`: a tela que chega pode já ter trocado a faixa. */
export function stopMusic(name: TrackName): void {
  if (current?.name !== name) return;
  const old = current;
  current = null;
  fade(old.player, 0, () => release(old.player));
}

// O botão de som do app também silencia a música.
useSound.subscribe((state) => {
  if (!current) return;
  try {
    if (state.enabled) current.player.play();
    else current.player.pause();
  } catch {
    // ignora
  }
});
