import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useActiveTrack, useDictionary, useDictionaryMark, useStats } from '@/api/hooks';
import type { DictionaryEntry } from '@/api/types';
import { Button } from '@/components/Button';
import { IntroTour } from '@/components/IntroTour';
import { LevelBar } from '@/components/LevelBar';
import { ErrorState, LoadingState } from '@/components/States';
import { Text } from '@/components/Text';
import { normalizeAnswer } from '@/lib/text';
import { dictionaryTour } from '@/lib/tour-content';
import { HelpButton } from '@/components/HelpButton';
import { useTour } from '@/lib/tour';
import { radius, useTheme } from '@/theme/theme';

type Filter = 'all' | 'todo' | 'done';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'todo', label: 'Não memorizadas' },
  { id: 'done', label: 'Memorizadas' },
];

const Row = memo(function Row({ entry, onToggle }: { entry: DictionaryEntry; onToggle: (entry: DictionaryEntry) => void }) {
  const theme = useTheme();
  const reading = [entry.reading, entry.romanization].filter(Boolean).join(' · ');
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: radius.lg,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: entry.memorized ? theme.primary : theme.border,
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: entry.memorized }}
        accessibilityLabel={`Memorizei ${entry.text}`}
        hitSlop={8}
        onPress={() => onToggle(entry)}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: entry.memorized ? theme.primary : 'transparent',
          borderWidth: 2,
          borderColor: entry.memorized ? theme.primary : theme.border,
        }}
      >
        {entry.memorized ? <Ionicons name="checkmark" size={22} color={theme.onPrimary} /> : null}
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading">{entry.text}</Text>
        {reading ? <Text variant="caption" tone="muted">{reading}</Text> : null}
        <Text variant="caption" tone="primary" style={{ fontWeight: '600' }}>{entry.meaning}</Text>
      </View>
    </View>
  );
});

export default function DictionaryScreen() {
  const theme = useTheme();
  const router = useRouter();
  const active = useActiveTrack();
  const dictionary = useDictionary(active.slug);
  const mark = useDictionaryMark(active.slug);
  const stats = useStats();
  const tour = useTour('dictionary');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const data = dictionary.data;
  const markMutate = mark.mutate;
  const toggle = useCallback(
    (entry: DictionaryEntry) => markMutate({ termId: entry.termId, memorized: !entry.memorized }),
    [markMutate],
  );

  const shown = useMemo(() => {
    if (!data) return [];
    const needle = normalizeAnswer(query);
    return data.entries.filter((entry) => {
      if (filter === 'todo' && entry.memorized) return false;
      if (filter === 'done' && !entry.memorized) return false;
      if (!needle) return true;
      return normalizeAnswer(`${entry.text} ${entry.meaning} ${entry.romanization ?? ''}`).includes(needle);
    });
  }, [data, query, filter]);

  if (!active.slug) {
    return <ErrorState message="Escolha uma área para abrir o dicionário." onRetry={() => router.replace('/areas')} />;
  }
  if (dictionary.isPending) return <LoadingState label="Abrindo o dicionário…" />;
  if (dictionary.isError || !data) {
    return <ErrorState message={dictionary.error?.message ?? 'Não foi possível abrir o dicionário.'} onRetry={() => void dictionary.refetch()} />;
  }

  const memorizedWords = stats.data?.memorizedWords ?? data.memorizedCount;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ padding: 20, paddingBottom: 8, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} hitSlop={10}>
            <Ionicons name="arrow-back" size={26} color={theme.text} />
          </Pressable>
          <HelpButton slides={dictionaryTour} />
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="display">Meu dicionário</Text>
          <Text tone="muted">
            {`${data.entries.length} ${data.entries.length === 1 ? 'palavra estudada' : 'palavras estudadas'} · ${data.memorizedCount} memorizadas`}
          </Text>
        </View>
        <LevelBar memorized={memorizedWords} />
        {data.entries.length > 0 ? (
          <>
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Buscar palavra"
              placeholderTextColor={theme.muted}
              style={{
                minHeight: 48,
                paddingHorizontal: 16,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: theme.border,
                backgroundColor: theme.surface,
                color: theme.text,
                fontSize: 16,
              }}
            />
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {FILTERS.map((item) => {
                const on = filter === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setFilter(item.id)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: on ? theme.primary : theme.surface,
                      borderWidth: 1,
                      borderColor: on ? theme.primary : theme.border,
                    }}
                  >
                    <Text variant="caption" tone={on ? 'onPrimary' : 'text'} style={{ fontWeight: '600' }}>{item.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </View>

      {data.entries.length === 0 ? (
        <View style={{ padding: 20, gap: 14 }}>
          <Text variant="heading">Ainda não há palavras aqui</Text>
          <Text tone="muted">
            As palavras aparecem depois que você as estuda em um nível, num desafio ou no caderno de memorização.
          </Text>
          <Button label="Ir para as lições" onPress={() => router.replace('/trail')} />
        </View>
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(entry) => entry.termId}
          renderItem={({ item }) => <Row entry={item} onToggle={toggle} />}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 60, gap: 10 }}
          ListEmptyComponent={<Text tone="muted">Nenhuma palavra encontrada.</Text>}
        />
      )}
      <IntroTour visible={tour.visible} slides={dictionaryTour} onClose={tour.dismiss} />
    </SafeAreaView>
  );
}
