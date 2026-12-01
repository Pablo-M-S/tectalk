import { Fragment, useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCompleteStory, useStory } from '@/api/hooks';
import type { Story, StoryCharacter, StoryChunk, StoryLine } from '@/api/types';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { ErrorState, LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { cue } from '@/lib/feedback';
import { speak, stopSpeaking, useSpeech } from '@/lib/speech';
import { radius, useTheme } from '@/theme/theme';

const hasGap = (chunks: StoryChunk[]) => chunks.some((chunk) => chunk.options);

/** Ordem fixa por linha: as opções não dançam a cada renderização, e a certa não fica sempre no mesmo lugar. */
function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let state = seed * 9301 + 49297;
  for (let i = out.length - 1; i > 0; i--) {
    state = (state * 9301 + 49297) % 233280;
    const j = Math.floor((state / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function spoken(line: StoryLine, spaced: boolean): string {
  if (line.type === 'question') return line.prompt;
  return line.chunks.map((chunk) => chunk.t).join(spaced ? ' ' : '');
}

function Avatar({ character, size = 44 }: { character: StoryCharacter; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `${character.color}33`,
        borderWidth: 2,
        borderColor: character.color,
      }}
    >
      <Text style={{ fontSize: size * 0.52, lineHeight: size * 0.66 }}>{character.emoji}</Text>
    </View>
  );
}

function SpeakerIcon({ onPress, label }: { onPress: () => void; label: string }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress} style={{ paddingTop: 2 }}>
      <Ionicons name="volume-high" size={24} color={theme.primary} />
    </Pressable>
  );
}

interface SentenceProps {
  chunks: StoryChunk[];
  spaced: boolean;
  answer?: string;
  tip: number | null;
  onTip: (chunk: number) => void;
}

/** Frase com cada trecho sublinhado; tocar mostra a tradução do trecho. A lacuna aparece em branco até ser respondida. */
function Sentence({ chunks, spaced, answer, tip, onTip }: SentenceProps) {
  const theme = useTheme();
  return (
    <Text variant="heading" style={{ flex: 1, fontWeight: '500', lineHeight: 32 }}>
      {chunks.map((chunk, index) => {
        const gap = Boolean(chunk.options);
        const filled = gap && answer !== undefined;
        const label = gap && !filled ? '       ' : chunk.t;
        return (
          <Fragment key={index}>
            <Text
              variant="heading"
              onPress={gap && !filled ? undefined : () => onTip(index)}
              style={{
                fontWeight: filled ? '700' : '500',
                lineHeight: 32,
                color: filled ? theme.success : tip === index ? theme.primaryText : theme.text,
                textDecorationLine: 'underline',
                textDecorationColor: gap && !filled ? theme.primary : theme.muted,
              }}
            >
              {label}
            </Text>
            {spaced && index < chunks.length - 1 ? ' ' : ''}
          </Fragment>
        );
      })}
    </Text>
  );
}

export default function StoryScreen() {
  const { id, lessonId } = useLocalSearchParams<{ id: string; lessonId?: string }>();
  const theme = useTheme();
  const router = useRouter();
  const query = useStory(id);
  const complete = useCompleteStory();
  const autoPlay = useSpeech((state) => state.autoPlay);

  const [visible, setVisible] = useState(1);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [wrong, setWrong] = useState<Record<number, string[]>>({});
  const [tip, setTip] = useState<{ line: number; chunk: number } | null>(null);
  const [full, setFull] = useState<Record<number, boolean>>({});
  const [listening, setListening] = useState(false);
  const listenRef = useRef(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const story: Story | null = query.data?.story ?? null;

  // O tipo do ref do ScrollView varia com a versão do React Native; o método existe em tempo de execução.
  const scrollDown = useCallback(() => {
    (scroller.current as unknown as { scrollToEnd?: (options: { animated: boolean }) => void } | null)?.scrollToEnd?.({
      animated: true,
    });
  }, []);

  const speakLine = useCallback(
    (index: number, onDone?: () => void) => {
      if (!story) return;
      const line = story.lines[index];
      if (!line || line.type === 'question') {
        onDone?.();
        return;
      }
      const gender = line.type === 'say' ? story.characters.find((c) => c.id === line.speaker)?.gender : undefined;
      speak(spoken(line, story.spaced !== false), 'normal', undefined, undefined, { gender, onDone });
    },
    [story],
  );

  // Cada fala nova é lida sozinha, exceto as que têm lacuna (essas são lidas ao responder).
  useEffect(() => {
    if (!story || !autoPlay) return;
    const line = story.lines[visible - 1];
    if (line && line.type !== 'question' && !hasGap(line.chunks)) speakLine(visible - 1);
  }, [visible, story, autoPlay, speakLine]);

  useEffect(
    () => () => {
      listenRef.current = false;
      stopSpeaking();
    },
    [],
  );

  if (query.isPending) return <LoadingState label="Abrindo a história…" />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />;
  if (!story) return <ErrorState message="Esta história não está mais disponível." onRetry={() => router.back()} />;

  const lines = story.lines;
  const index = visible - 1;
  const current = lines[index];
  const pending = answers[index] === undefined && (current.type === 'question' || (current.type === 'say' && hasGap(current.chunks)));
  const isLast = visible === lines.length;
  const characterOf = (speaker: string) => story.characters.find((c) => c.id === speaker);
  const progress = (pending ? visible - 1 : visible) / lines.length;

  const interactiveLines = lines.flatMap((line, i) =>
    line.type === 'question' || (line.type === 'say' && hasGap(line.chunks)) ? [i] : [],
  );

  const pick = (option: string) => {
    if (!pending) return;
    const right =
      current.type === 'question'
        ? current.options.indexOf(option) === current.correct
        : current.chunks.find((chunk) => chunk.options)?.t === option;
    if (right) {
      cue('correct');
      setAnswers((state) => ({ ...state, [index]: option }));
      if (current.type === 'say') speakLine(index);
    } else {
      cue('wrong');
      setWrong((state) => ({ ...state, [index]: [...(state[index] ?? []), option] }));
    }
  };

  const next = () => {
    cue('tap');
    setTip(null);
    setVisible((value) => Math.min(lines.length, value + 1));
    requestAnimationFrame(scrollDown);
  };

  const finish = () => {
    stopSpeaking();
    listenRef.current = false;
    const correct = interactiveLines.filter((i) => !wrong[i]?.length).length;
    complete.mutate(
      { storyId: story.id, correct },
      {
        onSuccess: (data) =>
          router.replace({
            pathname: '/result',
            params: {
              kind: 'story',
              ...(lessonId ? { lessonId } : {}),
              correct: String(data.correct),
              total: String(data.total),
              xp: String(data.xpEarned),
              streak: String(data.stats.currentStreak),
              xpTotal: String(data.stats.xp),
            },
          }),
        onError: (error) =>
          Alert.alert('Não foi possível salvar', error.message, [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Tentar de novo', onPress: finish },
          ]),
      },
    );
  };

  const listenAll = () => {
    if (listening) {
      listenRef.current = false;
      stopSpeaking();
      setListening(false);
      return;
    }
    listenRef.current = true;
    setListening(true);
    const play = (i: number) => {
      if (!listenRef.current) return;
      if (i >= lines.length) {
        listenRef.current = false;
        setListening(false);
        return;
      }
      speakLine(i, () => play(i + 1));
    };
    play(0);
  };

  const options =
    current.type === 'question'
      ? current.options
      : current.type === 'say'
        ? shuffled(current.chunks.find((chunk) => chunk.options)?.options ?? [], index + 1)
        : [];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 12 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Sair da história" hitSlop={12} onPress={() => router.back()}>
          <Ionicons name="close" size={28} color={theme.muted} />
        </Pressable>
        <ProgressBar value={progress} />
      </View>

      <ScrollView
        ref={scroller}
        contentContainerStyle={{ padding: 20, paddingBottom: 28, gap: 18 }}
        onContentSizeChange={scrollDown}
      >
        <View style={{ alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <View
            style={{
              width: 132,
              height: 132,
              borderRadius: 30,
              backgroundColor: theme.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {story.characters.slice(0, 2).map((character, i) => (
              <View key={character.id} style={{ position: 'absolute', top: i === 0 ? 14 : 66, left: i === 0 ? 12 : 70 }}>
                <Avatar character={character} size={52} />
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ouvir: ${story.title}`}
            onPress={() => speak(story.title)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
          >
            <Ionicons name="volume-high" size={22} color={theme.primary} />
            <Text variant="title">{story.title}</Text>
          </Pressable>
          <Text tone="muted">{story.titlePt}</Text>
        </View>

        {lines.slice(0, visible).map((line, i) => {
          const answered = answers[i];
          const lineTip = tip && tip.line === i ? tip.chunk : null;

          if (line.type === 'question') {
            return (
              <View
                key={i}
                style={{ padding: 16, borderRadius: radius.lg, backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.primary, gap: 6 }}
              >
                <Text variant="label" tone="primary">Pergunta</Text>
                <Text variant="heading">{line.prompt}</Text>
                <Text tone="muted">{line.promptPt}</Text>
                {answered !== undefined ? (
                  <Text tone="success" style={{ fontWeight: '600' }}>{answered}</Text>
                ) : null}
              </View>
            );
          }

          const character = line.type === 'say' ? characterOf(line.speaker) : undefined;
          const chunk = lineTip !== null ? line.chunks[lineTip] : undefined;
          const body = (
            <View style={{ flex: 1, gap: 8 }}>
              <View
                style={
                  line.type === 'say'
                    ? {
                        flexDirection: 'row',
                        gap: 10,
                        padding: 14,
                        borderRadius: 20,
                        backgroundColor: theme.surface,
                        borderWidth: 2,
                        borderColor: theme.border,
                      }
                    : { flexDirection: 'row', gap: 10 }
                }
              >
                <SpeakerIcon label="Ouvir a fala" onPress={() => speakLine(i)} />
                <Sentence
                  chunks={line.chunks}
                  spaced={story.spaced !== false}
                  answer={answered}
                  tip={lineTip}
                  onTip={(c) => setTip((state) => (state && state.line === i && state.chunk === c ? null : { line: i, chunk: c }))}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ver a frase em português"
                  hitSlop={10}
                  onPress={() => setFull((state) => ({ ...state, [i]: !state[i] }))}
                  style={{ paddingTop: 2 }}
                >
                  <Ionicons name="language-outline" size={22} color={full[i] ? theme.primary : theme.muted} />
                </Pressable>
              </View>
              {chunk?.pt ? (
                <View
                  style={{
                    alignSelf: 'flex-start',
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    borderRadius: 16,
                    backgroundColor: theme.surfaceAlt,
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <Text variant="heading" style={{ fontWeight: '500' }}>{chunk.pt}</Text>
                </View>
              ) : null}
              {full[i] ? <Text tone="muted" style={{ fontStyle: 'italic' }}>{line.pt}</Text> : null}
            </View>
          );

          return line.type === 'say' && character ? (
            <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Avatar character={character} />
              {body}
            </View>
          ) : (
            <View key={i}>{body}</View>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8, gap: 10 }}>
        {pending ? (
          options.map((option) => {
            const missed = wrong[index]?.includes(option) ?? false;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                disabled={missed}
                onPress={() => pick(option)}
                style={({ pressed }) => ({
                  minHeight: 52,
                  paddingHorizontal: 16,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: missed ? theme.dangerSoft : theme.surface,
                  borderWidth: 2,
                  borderColor: missed ? theme.danger : theme.border,
                  opacity: missed ? 0.6 : pressed ? 0.8 : 1,
                })}
              >
                <Text variant="heading" style={{ fontWeight: '600' }}>{option}</Text>
              </Pressable>
            );
          })
        ) : (
          <>
            {isLast ? (
              <Button label={listening ? 'Parar leitura' : 'Ouvir a conversa'} variant="secondary" onPress={listenAll} />
            ) : null}
            <Button
              label={isLast ? 'Concluir' : 'Continuar'}
              loading={complete.isPending}
              onPress={isLast ? finish : next}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
