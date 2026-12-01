import { useRef, useState } from 'react';
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { TourSlide } from '@/lib/tour-content';
import { radius, useTheme } from '@/theme/theme';
import { Button } from './Button';
import { Text } from './Text';

interface CardProps {
  slides: TourSlide[];
  onClose: () => void;
  /** Texto do botão da última página. */
  finishLabel?: string;
  /** Mostra "Pular" enquanto não é a última página. */
  skippable?: boolean;
}

/** Cartão com páginas que se passam para o lado e bolinhas de posição; usado no pop-up central e nos destaques. */
export function TourCard({ slides, onClose, finishLabel = 'Entendi', skippable = true }: CardProps) {
  const theme = useTheme();
  const scroll = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const last = index === slides.length - 1;

  // A bolinha acompanha o deslize em tempo real, não só quando o movimento termina.
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const page = Math.min(slides.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width)));
    setIndex((current) => (current === page ? current : page));
  };

  const next = () => {
    if (last) return finish();
    scroll.current?.scrollTo({ x: width * (index + 1), animated: true });
    setIndex(index + 1);
  };

  const finish = () => {
    setIndex(0);
    onClose();
  };

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: theme.border,
        paddingTop: 12,
        paddingBottom: 20,
        overflow: 'hidden',
      }}
    >
      <View style={{ alignItems: 'flex-end', paddingHorizontal: 16, minHeight: 28 }}>
        {skippable && !last ? (
          <Pressable accessibilityRole="button" onPress={finish} hitSlop={10}>
            <Text variant="caption" tone="muted" style={{ fontWeight: '600' }}>Pular</Text>
          </Pressable>
        ) : null}
      </View>

      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <ScrollView
          ref={scroll}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {slides.map((slide) => (
            <View key={slide.title} style={{ width: width || 1, paddingHorizontal: 24, alignItems: 'center', gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {slide.icons.map((icon, i) => (
                  <View key={`${icon}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {i > 0 ? <Ionicons name="arrow-forward" size={16} color={theme.muted} /> : null}
                    <View
                      style={{
                        width: slide.icons.length > 1 ? 56 : 72,
                        height: slide.icons.length > 1 ? 56 : 72,
                        borderRadius: 36,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: icon === 'ribbon' ? theme.xpSoft : theme.primarySoft,
                      }}
                    >
                      <Ionicons
                        name={icon}
                        size={slide.icons.length > 1 ? 26 : 34}
                        color={icon === 'ribbon' ? theme.xp : theme.primary}
                      />
                    </View>
                  </View>
                ))}
              </View>
              <Text variant="title" style={{ textAlign: 'center' }}>{slide.title}</Text>
              <Text tone="muted" style={{ textAlign: 'center' }}>{slide.body}</Text>
            </View>
          ))}
        </ScrollView>
      </View>

      <View
        accessibilityLabel={`Página ${index + 1} de ${slides.length}`}
        style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 20, marginBottom: 18 }}
      >
        {slides.map((slide, i) => (
          <View
            key={slide.title}
            style={{
              height: 8,
              width: i === index ? 22 : 8,
              borderRadius: 4,
              backgroundColor: i === index ? theme.primary : theme.border,
            }}
          />
        ))}
      </View>

      <View style={{ paddingHorizontal: 20 }}>
        <Button label={last ? finishLabel : 'Próximo'} onPress={next} />
      </View>
    </View>
  );
}
