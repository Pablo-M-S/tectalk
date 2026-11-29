import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useParticlePractice, useParticles } from '@/api/hooks';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { ErrorState, LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { cue } from '@/lib/feedback';
import { buildCycle, isParticleAnswer } from '@/lib/particles';
import { radius, useTheme } from '@/theme/theme';

/**
 * Ciclo de prática: sempre da primeira partícula aprendida até a última liberada,
 * sem escolher por onde começar.
 */
export default function ParticlesPracticeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const particles = useParticles();
  const save = useParticlePractice();
  const [round] = useState(() => Math.floor(Math.random() * 100));
  const steps = useMemo(() => buildCycle(particles.data?.items ?? [], round), [particles.data, round]);

  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const [hits, setHits] = useState(0);
  const saved = useRef(false);
  const done = steps.length > 0 && index >= steps.length;

  useEffect(() => {
    if (!done || saved.current) return;
    saved.current = true;
    save.mutate({ correct: hits, total: steps.length });
    // Registra uma única vez, ao terminar o ciclo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  if (particles.isPending) return <LoadingState label="Montando o ciclo…" />;
  if (particles.isError || !particles.data) {
    return <ErrorState message={particles.error?.message ?? 'Não foi possível abrir o exercício.'} onRetry={() => void particles.refetch()} />;
  }
  if (steps.length === 0) {
    return <ErrorState message="Ainda não há partículas para praticar." onRetry={() => router.back()} />;
  }

  const step = steps[Math.min(index, steps.length - 1)];

  const check = () => {
    if (checked !== null || !answer.trim()) return;
    const correct = isParticleAnswer(answer, step.text, step.romanization);
    cue(correct ? 'correct' : 'wrong');
    setChecked(correct);
    if (correct) setHits((n) => n + 1);
    else setMissed((list) => [...list, step.text]);
  };

  const next = () => {
    setAnswer('');
    setChecked(null);
    setIndex((i) => i + 1);
  };

  if (done) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 18, flexGrow: 1, justifyContent: 'center' }}>
          <Text variant="display">Ciclo concluído</Text>
          <Text variant="heading">{`${hits} de ${steps.length} partículas certas`}</Text>
          {missed.length > 0 ? (
            <View style={{ gap: 8 }}>
              <Text tone="muted">Para rever:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {missed.map((text, i) => (
                  <View key={`${text}-${i}`} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: theme.dangerSoft }}>
                    <Text variant="heading" tone="danger">{text}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text tone="muted">Nenhum erro. Todas as partículas liberadas estão no lugar.</Text>
          )}
          {save.data ? <Text variant="caption" tone="primary">{`+${save.data.xpEarned} XP`}</Text> : null}
          <View style={{ gap: 8 }}>
            <Button
              label="Praticar de novo, do começo"
              onPress={() => {
                saved.current = false;
                setIndex(0);
                setHits(0);
                setMissed([]);
                setAnswer('');
                setChecked(null);
              }}
            />
            <Button label="Voltar" variant="ghost" onPress={() => router.back()} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const last = index === steps.length - 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12} onPress={() => router.back()}>
            <Ionicons name="close" size={26} color={theme.muted} />
          </Pressable>
          <ProgressBar value={index / steps.length} />
          <Text variant="caption" tone="muted">{`${index + 1}/${steps.length}`}</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 28, gap: 20 }} keyboardShouldPersistTaps="handled">
          <Text variant="label" tone="muted">Qual partícula completa a frase?</Text>
          <View style={{ gap: 6 }}>
            <Text variant="display">{step.blanked}</Text>
            {step.translation ? <Text tone="muted">{step.translation}</Text> : null}
          </View>

          <TextInput
            value={answer}
            onChangeText={setAnswer}
            editable={checked === null}
            onSubmitEditing={check}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            placeholder="Digite em hiragana ou romaji"
            placeholderTextColor={theme.muted}
            style={{
              minHeight: 56,
              paddingHorizontal: 16,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: checked === null ? theme.border : checked ? theme.primary : theme.danger,
              backgroundColor: theme.surface,
              color: theme.text,
              fontSize: 22,
            }}
          />

          {checked !== null ? (
            <View
              style={{
                padding: 14,
                borderRadius: radius.md,
                gap: 6,
                backgroundColor: checked ? theme.successSoft : theme.dangerSoft,
              }}
            >
              <Text variant="heading" tone={checked ? 'success' : 'danger'}>
                {checked ? 'Certo!' : `Era ${step.text}${step.romanization ? ` (${step.romanization})` : ''}`}
              </Text>
              <Text variant="caption" style={{ fontWeight: '600' }}>{step.role}</Text>
              <Text variant="caption">{step.explanation}</Text>
              <Text variant="heading" style={{ marginTop: 4 }}>{step.sentence}</Text>
              {step.reading ? <Text variant="caption" tone="muted">{step.reading}</Text> : null}
            </View>
          ) : null}

          {checked === null ? (
            <Button label="Conferir" onPress={check} disabled={!answer.trim()} />
          ) : (
            <Button label={last ? 'Ver resultado' : 'Continuar'} onPress={next} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
