import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useActiveTrack, useParticles, useStats, useTrack, useTracks } from '@/api/hooks';
import { useAuth } from '@/auth/store';
import { useSelection } from '@/state/selection';
import type { LessonNode, TrackSummary } from '@/api/types';
import { Text } from '@/components/Text';
import { TopBar } from '@/components/TopBar';
import { Flag } from '@/components/Flag';
import { IntroTour } from '@/components/IntroTour';
import { Mascot } from '@/components/Mascot';
import { HandPointer } from '@/components/HandPointer';
import { LevelBar } from '@/components/LevelBar';
import { ErrorState, LoadingState } from '@/components/States';
import { alphabetsTour, lessonsTour } from '@/lib/tour-content';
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

/** Anel que pulsa em volta do elemento que o tutorial pede para tocar. */
function GlowRing() {
  const theme = useTheme();
  const glow = useRef(new Animated.Value(0.25)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.25, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [glow]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -5,
        left: -5,
        right: -5,
        bottom: -5,
        borderRadius: radius.lg + 5,
        borderWidth: 3,
        borderColor: theme.primary,
        opacity: glow,
      }}
    />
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

/** História que aparece na trilha depois de algumas lições; abre quando a lição anterior é concluída. */
function EventRow({ lesson, onPress }: { lesson: LessonNode; onPress: () => void }) {
  const theme = useTheme();
  const event = lesson.event;
  if (!event) return null;
  const locked = lesson.status !== 'COMPLETED';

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
        backgroundColor: locked ? theme.surfaceAlt : theme.primarySoft,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: locked ? theme.border : theme.primary,
        opacity: locked ? 0.6 : pressed ? 0.85 : 1,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface }}>
        <Ionicons name={locked ? 'lock-closed' : 'chatbubbles'} size={20} color={locked ? theme.muted : theme.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" tone={locked ? 'muted' : 'primary'}>Evento · História</Text>
        <Text variant="heading">{event.title}</Text>
        <Text variant="caption" tone="muted">
          {locked ? 'Conclua a lição acima para liberar' : event.completed ? 'Ler de novo' : 'Uma conversa curta com o vocabulário das últimas lições'}
        </Text>
      </View>
      <Ionicons
        name={event.completed ? 'checkmark-circle' : 'chevron-forward'}
        size={22}
        color={event.completed ? theme.success : theme.muted}
      />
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
  const particles = useParticles(active.summary?.targetLanguage === 'JA');
  const [kanaInfo, setKanaInfo] = useState(false);
  const holding = useLoadingHold(active.isLoading || Boolean(fallback) || (Boolean(active.slug) && track.isPending));

  const refresh = async () => {
    setRefreshing(true);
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
  const pointing = tour.ready && !tour.visible && hint.visible;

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
    kana.length > 0 && kanaTour.ready && kanaTour.visible && tour.ready && !tour.visible && hint.ready && !hint.visible;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40, gap: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.primary} />}
      >
        <TopBar />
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

        <View style={{ paddingBottom: pointing ? 40 : 0 }}>
          <View>
            {pointing ? <GlowRing /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Meu dicionário"
              onPress={() => {
                hint.dismiss();
                router.push('/dictionary');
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
            {pointing ? <HandPointer label="Toque aqui" /> : null}
          </View>
        </View>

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
              <View key={lesson.id} style={{ gap: 10 }}>
                <LessonRow lesson={lesson} onPress={() => router.push(`/levels/${lesson.id}`)} />
                <EventRow lesson={lesson} onPress={() => router.push({ pathname: '/story/[id]', params: { id: lesson.id } })} />
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      <IntroTour visible={tour.visible} slides={lessonsTour} onClose={tour.dismiss} />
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
