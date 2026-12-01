import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAllTracks, useTrack } from '@/api/hooks';
import { useAuth } from '@/auth/store';
import { BrandSplash, brandSplashPlayed } from '@/components/BrandSplash';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/theme';
import { LoadingState } from '@/components/States';
import { useAudioGate } from '@/lib/audio-gate';
import { useSelection } from '@/state/selection';

/** Tempo mínimo do personagem na tela de carregamento, depois da abertura com o nome. */
const CHARACTER_MS = 3000;

export default function Index() {
  const [splash, setSplash] = useState(!brandSplashPlayed());
  const endSplash = useCallback(() => setSplash(false), []);
  const unlocked = useAudioGate((state) => state.unlocked);
  const unlock = useAudioGate((state) => state.unlock);

  // Navegadores só tocam som depois de um toque: a abertura espera por ele.
  if (splash && !unlocked) return <StartGate onStart={unlock} />;

  // O nome do app abre primeiro; o resto segue carregando por trás.
  if (splash) return <BrandSplash onDone={endSplash} />;
  return <Launch />;
}

function Launch() {
  const status = useAuth((state) => state.status);
  const onboarded = useAuth((state) => state.onboarded);
  const user = useAuth((state) => state.user);
  const saved = useSelection((state) => state.slug);
  const ready = useSelection((state) => state.ready);
  const tracks = useAllTracks();
  // Quem já escolheu uma área volta direto para as lições dela.
  const all = tracks.data ?? [];
  const current =
    all.find((t) => t.slug === saved && t.targetLanguage === user?.targetLanguage) ??
    all.find((t) => t.profession === user?.profession && t.targetLanguage === user?.targetLanguage);
  // As lições são lidas aqui, ainda atrás da tela de carregamento, para a Trilha abrir já pronta.
  const detail = useTrack(current?.slug);
  const waiting =
    onboarded === null || !ready || (onboarded === true && (tracks.isPending || (Boolean(current) && detail.isPending)));

  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSeen(true), CHARACTER_MS);
    return () => clearTimeout(timer);
  }, []);

  if (status !== 'signedIn') return <Redirect href="/login" />;
  // Contas que já existiam aguardam a resposta do servidor para saber se falta o questionário.
  if (!seen || waiting) return <LoadingState label="Conectando ao servidor…" />;
  if (!onboarded) return <Redirect href="/onboarding" />;

  if (!current) return <Redirect href="/areas" />;
  return <OpenTrail slug={current.slug} />;
}

function OpenTrail({ slug }: { slug: string }) {
  const select = useSelection((state) => state.select);
  const selected = useSelection((state) => state.slug);
  useEffect(() => {
    if (selected !== slug) select(slug);
  }, [selected, slug, select]);
  return selected === slug ? <Redirect href="/trail" /> : null;
}

function StartGate({ onStart }: { onStart: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onStart}
      accessibilityRole="button"
      accessibilityLabel="Toque para começar"
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: theme.bg }}
    >
      <Text style={{ color: theme.primary, fontSize: 60, lineHeight: 72, fontWeight: '800', letterSpacing: -1.5 }}>TecTalk</Text>
      <View style={{ paddingHorizontal: 26, paddingVertical: 12, borderRadius: 24, backgroundColor: theme.primary }}>
        <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '700' }}>Toque para começar</Text>
      </View>
    </Pressable>
  );
}
