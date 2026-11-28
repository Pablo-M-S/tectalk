import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { wordLevel } from '@/lib/level';
import { useTheme } from '@/theme/theme';
import { Text } from './Text';

const BAR = 16;
const ICON = 48;

interface Props {
  /** Palavras marcadas como memorizadas no Meu dicionário. */
  memorized: number;
  onPress?: () => void;
}

/** Barra de Level: enche a cada palavra memorizada. */
export function LevelBar({ memorized, onPress }: Props) {
  const theme = useTheme();
  const now = wordLevel(memorized);
  const fill = useRef(new Animated.Value(now.ratio)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const lastLevel = useRef(now.level);

  useEffect(() => {
    Animated.timing(fill, { toValue: now.ratio, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    if (now.level > lastLevel.current) {
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.25, duration: 160, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    }
    lastLevel.current = now.level;
  }, [now.level, now.ratio, fill, pulse]);

  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`Level ${now.level}, ${now.into} de ${now.needed} palavras memorizadas`}
      disabled={!onPress}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center' }}
    >
      <Animated.View
        style={{
          width: ICON,
          height: ICON,
          borderRadius: ICON / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.xp,
          zIndex: 2,
          transform: [{ scale: pulse }],
        }}
      >
        <Ionicons name="ribbon" size={26} color="#FFFFFF" />
      </Animated.View>

      <View style={{ flex: 1, marginLeft: -14, gap: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 20 }}>
          <Text variant="label" style={{ color: theme.xp }}>{`Level ${now.level}`}</Text>
          <Text variant="caption" tone="muted">{`${now.into}/${now.needed} palavras`}</Text>
        </View>
        <View style={{ height: BAR, borderRadius: BAR / 2, backgroundColor: theme.xpSoft, overflow: 'hidden' }}>
          <Animated.View
            style={{
              height: '100%',
              borderRadius: BAR / 2,
              backgroundColor: theme.xp,
              width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
            }}
          />
        </View>
      </View>
    </Pressable>
  );
}
