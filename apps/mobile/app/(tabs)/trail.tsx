import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useActiveTrack, useParticles, useStats, useTrack, useTracks } from '@/api/hooks';
import { useAuth } from '@/auth/store';
import { syncContent } from '@/sync/content-sync';
import { syncProgress } from '@/sync/progress-sync';
import { useSelection } from '@/state/selection';
import type { LessonNode, TrackSummary } from '@/api/types';
import { Text } from '@/components/Text';
import { TopBar } from '@/components/TopBar';
import { Flag } from '@/components/Flag';
import { IntroTour } from '@/components/IntroTour';
import { Mascot } from '@/components/Mascot';
import { Spotlight } from '@/components/Spotlight';
import { TourCard } from '@/components/TourCard';
import { LevelBar } from '@/components/LevelBar';
import { ErrorState, LoadingState } from '@/components/States';
import { alphabetsTour, gameTour, lessonsHelpTour, lessonsTour } from '@/lib/tour-content';
import { irisGo } from '@/lib/iris';
import { useTargets } from '@/lib/spotlight';
import { useSpotlightTarget } from '@/lib/useSpotlightTarget';
import { useTour } from '@/lib/tour';
import { useLoadingHold } from '@/lib/useLoadingHold';
import { formatPercent } from '@/lib/text';
import { radius, useTheme } from '@/theme/theme';

function Chip({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: theme.border,
      }}
    >
      <Ionicons name={icon} size={16} color={theme.primary} />
      <Text variant="caption" style={{ fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const KANA = [
  { slug: 'hiragana-pt-ja', sample: 'あ' },
  { slug: 'katakana-pt-ja', sample: 'ア' },
] as const;

/** Alfabeto japonês dentro das lições: mostra o progresso e abre a lista de lições ao tocar. */
function AlphabetCard({
  summary,
  sample,
  defaultOpen,
  onLesson,
}: {
  summary: TrackSummary;
  sample: string;
  defaultOpen: boolean;
  onLesson: (lesson: LessonNode) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const detail = useTrack(open ? summary.slug : undefined);
  const done = summary.lessonCount > 0 && summary.completedCount >= summary.lessonCount;

  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, overflow: 'hidden' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, opacity: pressed ? 0.85 : 1 })}
      >
        <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
          <Text variant="title" tone="primary">{sample}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{summary.title}</Text>
          <Text variant="caption" tone="muted">
            {done ? 'Concluído' : `${summary.completedCount} de ${summary.lessonCount} lições`}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted} />
      </Pressable>

      {open ? (
        <View style={{ gap: 10, padding: 14, paddingTop: 2 }}>
          {detail.isPending ? <ActivityIndicator color={theme.primary} /> : null}
          {detail.data?.units.map((unit) => (
            <View key={unit.id} style={{ gap: 8 }}>
              <Text variant="label" tone="muted">{unit.title}</Text>
              {unit.lessons.map((lesson) => (
                <LessonRow key={lesson.id} lesson={lesson} onPress={() => onLesson(lesson)} />
              ))}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Recado curto ao lado do elemento destacado. */
function Callout({ title, body }: { title: string; body: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        gap: 6,
        padding: 16,
        borderRadius: radius.lg,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: theme.border,
      }}
    >
      <Text variant="title">{title}</Text>
      <Text tone="muted">{body}</Text>
    </View>
  );
}

function LessonRow({ lesson, onPress }: { lesson: LessonNode; onPress: () => void }) {
  const theme = useTheme();
  const locked = lesson.status === 'LOCKED';
  const completed = lesson.status === 'COMPLETED';

  const iconName: keyof typeof Ionicons.glyphMap = locked ? 'lock-closed' : completed ? 'checkmark' : 'play';
  const iconBg = locked ? theme.surfaceAlt : completed ? theme.successSoft : theme.primarySoft;
  const iconFg = locked ? theme.muted : completed ? theme.success : theme.primary;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={locked}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 14,
        borderRadius: radius.lg,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: theme.border,
        opacity: locked ? 0.55 : pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: iconBg }}>
        <Ionicons name={iconName} size={20} color={iconFg} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading">{lesson.title}</Text>
        <Text variant="caption" tone="muted">
          {lesson.levelCount > 0
            ? `${lesson.levelsCompleted} de ${lesson.levelCount} níveis · ${lesson.termCount} termos`
            : `${lesson.termCount} termos`}
          {lesson.bestScore !== null ? ` · melhor ${formatPercent(lesson.bestScore)}` : ''}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.muted} />
    </Pressable>
  );
}

export default function TrailScreen() {
  const theme = useTheme();
  const router = useRouter();
  const active = useActiveTrack();
  const track = useTrack(active.slug);
  const stats = useStats();
  const [refreshing, setRefreshing] = useState(false);
  const user = useAuth((state) => state.user);
  const select = useSelection((state) => state.select);
  const tracks = useTracks();
  // Sem trilha selecionada, mas com a profissão do perfil disponível no idioma: abre essa, sem passar pela escolha de áreas.
  const fallback = !active.slug ? tracks.data?.find((t) => t.profession === user?.profession) : undefined;
  useEffect(() => {
    if (fallback) select(fallback.slug);
  }, [fallback, select]);
  const tour = useTour('lessons');
  const hint = useTour('dictionaryHint');
  const kanaTour = useTour('alphabets');
  const noteHint = useTour('notebookHint');
  const notebook = useTour('notebook');
  const game = useTour('gameTour');
  const guide = useTour('guided');
  // Quem vê o tutorial das lições pela primeira vez entra no modo guiado: a navegação livre fica travada até o do jogo.
  useEffect(() => {
    if (tour.ready && tour.visible && guide.ready && guide.visible) guide.dismiss();
  }, [tour.ready, tour.visible, guide]);
  const particles = useParticles(active.summary?.targetLanguage === 'JA');
  const [kanaInfo, setKanaInfo] = useState(false);
  const holding = useLoadingHold(active.isLoading || Boolean(fallback) || (Boolean(active.slug) && track.isPending));
  // Os destaques são pop-ups por cima de tudo: só valem enquanto esta tela é a que a pessoa está vendo.
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const dictCard = useRef<View>(null);
  const noteCard = useRef<View>(null);
  const gameRect = useTargets((state) => state.rects.gameTab ?? null);
  // Sequência obrigatória: Meu dicionário → Caderno de memorização → aba do Jogo.
  // Só vale com a lista já na tela: antes disso os alvos não existem para medir.
  const shown = !holding && !(active.error ?? track.error) && Boolean(track.data);
  const intro = shown && focused && tour.ready && !tour.visible;
  const dictPointing = intro && hint.visible;
  const basics = intro && hint.ready && !hint.visible;
  const notePointing = basics && noteHint.visible && notebook.ready && notebook.visible;
  const gamePointing = basics && notebook.ready && !notebook.visible && game.visible;
  const dictRect = useSpotlightTarget(dictPointing, dictCard, scrollRef, scrollY);
  const noteRect = useSpotlightTarget(notePointing, noteCard, scrollRef, scrollY);

  // Se o alvo não puder ser medido, o tutorial não pode prender a pessoa: dispensa o passo.
  const stuck = (dictPointing && !dictRect) || (notePointing && !noteRect) || (gamePointing && !gameRect);
  useEffect(() => {
    if (!stuck) return;
    const timer = setTimeout(() => {
      if (dictPointing) hint.dismiss();
      else if (notePointing) noteHint.dismiss();
      else game.dismiss();
    }, 3000);
    return () => clearTimeout(timer);
  }, [stuck, dictPointing, notePointing, hint, noteHint, game]);

  const refresh = async () => {
    setRefreshing(true);
    // Puxar para atualizar também busca conteúdo e progresso novos no servidor, sem erro se estiver offline.
    await Promise.allSettled([syncProgress(), syncContent()]);
    await Promise.all([active.refetch(), track.refetch(), stats.refetch()]);
    setRefreshing(false);
  };

  if (!active.isLoading && !active.error && !active.slug && !fallback) return <Redirect href="/areas" />;

  if (holding && !(active.error ?? track.error)) {
    return <LoadingState label="Conectando ao servidor…" />;
  }

  const error = active.error ?? track.error;
  if (error || !track.data) {
    return <ErrorState message={error?.message ?? 'Nenhuma trilha disponível no momento.'} onRetry={() => void refresh()} />;
  }

  const summary = active.summary;

  // Quem estuda japonês vê os alfabetos no topo das lições, antes das unidades da profissão.
  const isAlphabet = summary?.profession === 'hiragana' || summary?.profession === 'katakana';
  const kana =
    summary?.targetLanguage === 'JA' && !isAlphabet
      ? KANA.flatMap((k) => {
          const found = tracks.data?.find((t) => t.slug === k.slug);
          return found ? [{ ...k, summary: found }] : [];
        })
      : [];
  const japanese = summary?.targetLanguage === 'JA' && !isAlphabet;
  const particleTotal = particles.data?.total ?? 0;
  const firstOpen = kana.find((k) => k.summary.completedCount < k.summary.lessonCount)?.slug;
  const kanaIntro =
    focused && kana.length > 0 && kanaTour.ready && kanaTour.visible && basics && notebook.ready && !notebook.visible && game.ready && !game.visible;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        ref={scrollRef}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.primary} />}
      >
        <TopBar help={lessonsHelpTour} />
        <View style={{ gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/areas')}
            hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
          >
            {summary ? (
              <>
                <Flag code={summary.sourceLanguage} height={16} />
                <Ionicons name="arrow-forward" size={12} color={theme.primary} />
                <Flag code={summary.targetLanguage} height={16} />
              </>
            ) : (
              <Ionicons name="grid-outline" size={14} color={theme.primary} />
            )}
            <Text variant="label" tone="primary">
              {summary ? `${summary.sourceLanguage} → ${summary.targetLanguage} · trocar de área` : 'Trocar de área'}
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <View style={{ flex: 1, gap: 6 }}>
              <Text variant="display">{track.data.title}</Text>
              <Text tone="muted">{track.data.description}</Text>
            </View>
            <Mascot role="intro" height={150} visible={0.62} halo />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Chip icon="calendar-outline" label={`${stats.data?.currentStreak ?? 0} dias seguidos`} />
        </View>

        <LevelBar memorized={stats.data?.memorizedWords ?? 0} onPress={() => router.push('/dictionary')} />

        <View ref={dictCard} collapsable={false}>
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Meu dicionário"
              onPress={() => {
                router.push('/dictionary');
                setTimeout(hint.dismiss, 400);
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                padding: 16,
                borderRadius: radius.lg,
                backgroundColor: theme.primary,
                opacity: pressed ? 0.88 : 1,
              })}
            >
              <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF33' }}>
                <Ionicons name="book" size={26} color={theme.onPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="heading" tone="onPrimary">Meu dicionário</Text>
                <Text variant="caption" tone="onPrimary" style={{ opacity: 0.9 }}>
                  {`${stats.data?.memorizedWords ?? 0} palavras memorizadas`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={theme.onPrimary} />
            </Pressable>
          </View>
        </View>

        <View ref={noteCard} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/notebook')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
            padding: 16,
            borderRadius: radius.lg,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Ionicons name="create-outline" size={26} color={theme.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="heading">Caderno de memorização</Text>
            <Text variant="caption" tone="muted">4 palavras por vez, escritas ao longo do dia</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.muted} />
        </Pressable>
        </View>

        {japanese && (kana.length > 0 || particleTotal > 0) ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="label" tone="muted">Fundamentos do japonês</Text>
              {kana.length > 0 ? (
                <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setKanaInfo(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="help-circle-outline" size={16} color={theme.primary} />
                  <Text variant="caption" tone="primary" style={{ fontWeight: '600' }}>Por que dois alfabetos?</Text>
                </Pressable>
              ) : null}
            </View>
            {kana.map((k) => (
              <AlphabetCard
                key={k.slug}
                summary={k.summary}
                sample={k.sample}
                defaultOpen={k.slug === firstOpen}
                onLesson={(lesson) => router.push(`/levels/${lesson.id}`)}
              />
            ))}
            {particleTotal > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/particles')}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  padding: 14,
                  borderRadius: radius.lg,
                  backgroundColor: theme.surface,
                  borderWidth: 1,
                  borderColor: theme.border,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.primarySoft }}>
                  <Text variant="title" tone="primary">は</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="heading">Partículas</Text>
                  <Text variant="caption" tone="muted">
                    {`${particles.data?.memorizedCount ?? 0} de ${particleTotal} memorizadas`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.muted} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {track.data.units.map((unit, index) => (
          <View key={unit.id} style={{ gap: 10 }}>
            <Text variant="label" tone="muted">{`Unidade ${index + 1} · ${unit.title}`}</Text>
            {unit.lessons.map((lesson) => (
              <LessonRow key={lesson.id} lesson={lesson} onPress={() => router.push(`/levels/${lesson.id}`)} />
            ))}
          </View>
        ))}
      </ScrollView>
      <IntroTour visible={tour.visible} slides={lessonsTour} onClose={tour.dismiss} />
      <Spotlight
        visible={dictPointing && !!dictRect}
        rect={dictRect}
        radius={radius.lg}
        placement="below"
        onPressTarget={() => {
          router.push('/dictionary');
          setTimeout(hint.dismiss, 400);
        }}
      >
        <Callout title="Abra o Meu dicionário" body="Toque no botão destacado para continuar. Lá você marca as palavras que já sabe." />
      </Spotlight>
      <Spotlight
        visible={notePointing && !!noteRect}
        rect={noteRect}
        radius={radius.lg}
        placement="below"
        onPressTarget={() => {
          router.push('/notebook');
          setTimeout(noteHint.dismiss, 400);
        }}
      >
        <Callout title="Agora, o Caderno de memorização" body="Toque no botão destacado para ver como ele funciona." />
      </Spotlight>
      <Spotlight
        visible={gamePointing && !!gameRect}
        rect={gameRect}
        radius={12}
        placement="above"
        onPressTarget={() => {
          game.dismiss();
          irisGo(() => router.navigate('/game'));
        }}
      >
        <TourCard
          slides={gameTour}
          skippable={false}
          finishLabel="Conhecer o jogo"
          onClose={() => {
            game.dismiss();
            irisGo(() => router.navigate('/game'));
          }}
        />
      </Spotlight>
      <IntroTour
        visible={kanaIntro || kanaInfo}
        slides={alphabetsTour}
        onClose={() => {
          setKanaInfo(false);
          kanaTour.dismiss();
        }}
      />
    </SafeAreaView>
  );
}
