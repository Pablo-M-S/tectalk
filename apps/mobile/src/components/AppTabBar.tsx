import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { useDrawer } from '@/state/drawer';
import { useTheme } from '@/theme/theme';
import { Text } from './Text';

type IconName = keyof typeof Ionicons.glyphMap;
type TabPath = '/trail' | '/practice' | '/review' | '/profile';

const TABS: { path: TabPath; label: string; icon: IconName }[] = [
  { path: '/trail', label: 'Trilha', icon: 'map-outline' },
  { path: '/practice', label: 'Prática', icon: 'shuffle-outline' },
  { path: '/review', label: 'Revisão', icon: 'repeat-outline' },
  { path: '/profile', label: 'Perfil', icon: 'person-outline' },
];

/** Telas em que a barra não aparece: a de abertura (que só redireciona) e o questionário inicial. */
const HIDDEN = ['/', '/onboarding'];

export const TAB_BAR_HEIGHT = 56;

/** Com o teclado aberto a barra sai do caminho, para não roubar espaço de quem está digitando. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** Quanto a barra ocupa na tela agora (zero quando está escondida). */
export function useTabBarVisible(): boolean {
  const pathname = usePathname();
  const keyboard = useKeyboardOpen();
  return !keyboard && !HIDDEN.includes(pathname);
}

/**
 * Barra de abas permanente: fica embaixo em qualquer tela do app. Nas telas fora das quatro abas
 * (lições, caderno, dicionário…) a última aba visitada continua marcada. O menu lateral abre por cima
 * dela, sem escondê-la: ela só fica escurecida junto com o fundo.
 */
export function AppTabBar() {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const setDrawerOpen = useDrawer((state) => state.setOpen);
  const last = useRef<TabPath>('/trail');

  const current = TABS.find((tab) => pathname === tab.path);
  if (current) last.current = current.path;
  const active = last.current;

  return (
    <View
      style={{
        flexDirection: 'row',
        height: TAB_BAR_HEIGHT + insets.bottom,
        paddingBottom: insets.bottom,
        backgroundColor: theme.surface,
        borderTopWidth: 1,
        borderTopColor: theme.border,
      }}
    >
      {TABS.map((tab) => {
        const selected = tab.path === active;
        const color = selected ? theme.primary : theme.muted;
        return (
          <Pressable
            key={tab.path}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            onPress={() => router.navigate(tab.path)}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
          >
            <Ionicons name={tab.icon} size={24} color={color} />
            <Text variant="caption" style={{ color, fontWeight: '600' }}>{tab.label}</Text>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir menu"
        onPress={() => setDrawerOpen(true)}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
      >
        <Ionicons name="menu-outline" size={24} color={theme.muted} />
        <Text variant="caption" style={{ color: theme.muted, fontWeight: '600' }}>Menu</Text>
      </Pressable>
    </View>
  );
}
