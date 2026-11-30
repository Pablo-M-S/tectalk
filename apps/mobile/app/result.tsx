import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button } from '@/components/Button';
import { Mascot, type MascotRole } from '@/components/Mascot';
import { Text } from '@/components/Text';
import { XpBar } from '@/components/XpBar';
import { xpProgress } from '@/lib/xp';
import { cue } from '@/lib/feedback';
import { radius, useTheme } from '@/theme/theme';

export default function ResultScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind: string; lessonId?: string; correct: string; total: string; xp: string; streak: string; xpTotal?: string }>();

  const correct = Number(params.correct ?? 0);
  const total = Number(params.total ?? 0);
  const streak = Number(params.streak ?? 0);
  const ratio = total > 0 ? correct / total : 0;
  const gained = Number(params.xp ?? 0);
  const xpTotal = params.xpTotal !== undefined ? Number(params.xpTotal) : undefined;
  const levelUp = xpTotal !== undefined && xpProgress(xpTotal).level > xpProgress(xpTotal - gained).level;

  useEffect(() => {
    cue('complete');
  }, []);

  const role: MascotRole = ratio >= 0.9 || levelUp ? 'great' : ratio >= 0.6 ? 'good' : 'bad';
  const headline = ratio >= 0.9 ? 'Excelente' : ratio >= 0.6 ? 'Bom trabalho' : 'Continue praticando';
  const note =
    params.kind === 'story'
      ? ratio >= 0.9
        ? 'Você leu o vocabulário em uso, sem tropeçar.'
        : 'Releia a conversa e toque nas palavras para ver a tradução.'
      : ratio >= 0.9
        ? 'Esses termos já estão firmes.'
        : 'Os termos que você errou voltam na revisão, no momento certo.';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg, padding: 24, justifyContent: 'space-between' }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <View style={{ gap: 8 }}>
          <View style={{ alignSelf: 'flex-start', marginBottom: 4 }}>
            <Mascot role={role} height={190} halo />
          </View>
          <Text variant="label" tone="primary">{params.kind === 'review' ? 'Revisão concluída' : params.kind === 'practice' ? 'Prática concluída' : params.kind === 'story' ? 'História concluída' : 'Nível concluído'}</Text>
          <Text variant="display">{headline}</Text>
          <Text tone="muted">{note}</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 12 }}>
          {[
            { label: 'Acertos', value: `${correct}/${total}` },
            { label: 'XP', value: `+${params.xp ?? 0}` },
            { label: 'Sequência', value: `${streak} ${streak === 1 ? 'dia' : 'dias'}` },
          ].map((item) => (
            <View
              key={item.label}
              style={{
                flex: 1,
                gap: 4,
                padding: 16,
                borderRadius: radius.lg,
                backgroundColor: theme.surface,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text variant="label" tone="muted">{item.label}</Text>
              <Text variant="title">{item.value}</Text>
            </View>
          ))}
        </View>

        {xpTotal !== undefined ? (
          <View style={{ gap: 8 }}>
            <XpBar xp={xpTotal} from={Math.max(0, xpTotal - gained)} />
            {levelUp ? <Text tone="primary" style={{ fontWeight: '600' }}>{`Seu XP subiu para o nível ${xpProgress(xpTotal).level}!`}</Text> : null}
          </View>
        ) : null}
      </View>

      <Button
        label="Continuar"
        onPress={() =>
          (params.kind === 'lesson' || params.kind === 'story') && params.lessonId
            ? router.dismissTo({ pathname: '/levels/[id]', params: { id: params.lessonId } })
            : router.replace('/trail')
        }
      />
    </SafeAreaView>
  );
}
