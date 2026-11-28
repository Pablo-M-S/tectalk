import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from '@/theme/theme';

/** Mão apontando para cima, balançando, com um recado curto. Fica logo abaixo do elemento destacado. */
export function HandPointer({ label }: { label: string }) {
  const theme = useTheme();
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: -10, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(bounce, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bounce]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', right: 20, top: '100%', marginTop: 2, alignItems: 'center', flexDirection: 'row', gap: 8 }}
    >
      <Text variant="label" style={{ color: theme.primaryText }}>{label}</Text>
      <Animated.View style={{ transform: [{ translateY: bounce }] }}>
        <Text style={{ fontSize: 40, lineHeight: 48 }}>👆</Text>
      </Animated.View>
    </View>
  );
}
