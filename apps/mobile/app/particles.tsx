import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useParticleMemorize, useParticles, useStats } from '@/api/hooks';
import type { ParticleItem } from '@/api/types';
import { Button } from '@/components/Button';
import { IntroTour } from '@/components/IntroTour';
import { LevelBar } from '@/components/LevelBar';
import { ProgressBar } from '@/components/ProgressBar';
import { ErrorState, LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { particlesTour } from '@/lib/tour-content';
import { HelpButton } from '@/components/HelpButton';
import { useTour } from '@/lib/tour';
import { radius, useTheme } from '@/theme/theme';

function ParticleCard({
  item,
  current,
  open,
  busy,
  onToggle,
  onMemorize,
}: {
  item: ParticleItem;
  current: boolean;
  open: boolean;
  busy: boolean;
  onToggle: () => void;
  onMemorize: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        borderRadius: radius.lg,
        backgroundColor: theme.surface,
        borderWidth: current ? 2 : 1,
        borderColor: current || item.memorized ? theme.primary : theme.border,
        overflow: 'hidden',
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, opacity: pressed ? 0.85 : 1 })}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: item.memorized ? theme.primary : theme.primarySoft,
          }}
        >
          <Text variant="title" tone={item.memorized ? 'onPrimary' : 'primary'}>{item.text}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading">{item.role}</Text>
          <Text variant="caption" tone="muted">
            {[item.romanization, current ? 'em estudo' : item.memorized ? 'memorizada' : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {item.memorized ? <Ionicons name="checkmark-circle" size={24} color={theme.primary} /> : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted} />
      </Pressable>

      {open ? (
        <View style={{ gap: 12, paddingHorizontal: 14, paddingBottom: 14 }}>
          <Text>{item.explanation}</Text>
          {item.usageNote ? <Text tone="muted">{item.usageNote}</Text> : null}

          {item.collocations.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {item.collocations.map((c) => (
                <View key={c} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: theme.surfaceAlt }}>
                  <Text variant="caption" style={{ fontWeight: '600' }}>{c}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {item.examples.map((example) => (
            <View key={example.sentence} style={{ padding: 12, borderRadius: radius.md, backgroundColor: theme.bg, gap: 2 }}>
              <Text variant="heading">{example.sentence}</Text>
              {example.reading ? <Text variant="caption" tone="muted">{example.reading}</Text> : null}
              {example.translation ? <Text variant="caption" tone="primary" style={{ fontWeight: '600' }}>{example.translation}</Text> : null}
            </View>
          ))}

          {current ? <Button label="Já memorizei ✓" onPress={onMemorize} loading={busy} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export default function ParticlesScreen() {
  const theme = useTheme();
  const router = useRouter();
  const particles = useParticles();
  const memorize = useParticleMemorize();
  const stats = useStats();
  const tour = useTour('particles');
  // Sem escolha do usuário, fica aberta a partícula em estudo.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const data = particles.data;

  if (particles.isPending) return <LoadingState label="Abrindo as partículas…" />;
  if (particles.isError || !data) {
    return <ErrorState message={particles.error?.message ?? 'Não foi possível abrir as partículas.'} onRetry={() => void particles.refetch()} />;
  }

  const expanded = openId === undefined ? data.currentId : openId;
  const finished = data.total > 0 && data.currentId === null;

  const confirm = (item: ParticleItem) =>
    Alert.alert('Memorizou mesmo?', `“${item.text}” passa a contar como uma palavra no seu Level e a próxima partícula é liberada.`, [
      { text: 'Ainda não', style: 'cancel' },
      {
        text: 'Tenho certeza',
        onPress: () =>
          memorize.mutate(item.termId, {
            onSuccess: (next) => setOpenId(next.currentId),
            onError: (error) => Alert.alert('Não foi possível salvar', error.message),
          }),
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} hitSlop={10}>
            <Ionicons name="arrow-back" size={26} color={theme.text} />
          </Pressable>
          <HelpButton slides={particlesTour} />
        </View>

        <View style={{ gap: 4 }}>
          <Text variant="display">Partículas</Text>
          <Text tone="muted">助詞 (じょし): as palavrinhas que mostram o papel de cada palavra na frase.</Text>
        </View>

        <LevelBar memorized={stats.data?.memorizedWords ?? 0} />

        {data.total === 0 ? (
          <Text tone="muted">As partículas ainda não estão disponíveis.</Text>
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <ProgressBar value={data.memorizedCount / data.total} />
              <Text variant="caption" tone="muted">{`${data.memorizedCount} de ${data.total} partículas memorizadas`}</Text>
            </View>

            <Button label="Praticar do começo" onPress={() => router.push('/particles-practice')} />
            <Text variant="caption" tone="muted" style={{ marginTop: -8 }}>
              O exercício sempre começa pela primeira partícula que você aprendeu e vai até a última liberada.
            </Text>

            {finished ? <Text variant="heading">Você memorizou todas as partículas!</Text> : null}

            {data.items.map((item) => (
              <ParticleCard
                key={item.termId}
                item={item}
                current={item.termId === data.currentId}
                open={expanded === item.termId}
                busy={memorize.isPending}
                onToggle={() => setOpenId(expanded === item.termId ? null : item.termId)}
                onMemorize={() => confirm(item)}
              />
            ))}

            {data.lockedCount > 0 ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: radius.lg,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: theme.border,
                }}
              >
                <Ionicons name="lock-closed" size={22} color={theme.muted} />
                <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                  {`${data.lockedCount} ${data.lockedCount === 1 ? 'partícula bloqueada' : 'partículas bloqueadas'}. Memorize a atual para liberar a próxima.`}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
      <IntroTour visible={tour.visible} slides={particlesTour} onClose={tour.dismiss} />
    </SafeAreaView>
  );
}
