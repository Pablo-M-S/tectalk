import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter } from 'expo-router';
import { useAuth } from '@/auth/store';
import { irisGo } from '@/lib/iris';
import { useGuided } from '@/lib/tour';
import { measureInWindow, useTargets } from '@/lib/spotlight';
import { useDrawer } from '@/state/drawer';
import { useTheme } from '@/theme/theme';
import { Text } from './Text';

type IconName = keyof typeof Ionicons.glyphMap;
type TabPath = '/trail' | '/practice' | '/game' | '/profile';

const TABS: { path: TabPath; label: string; icon: IconName }[] = [
  { path: '/trail', label: 'Trilha', icon: 'map-outline' },
  { path: '/practice', label: 'Prática', icon: 'shuffle-outline' },
  { path: '/game', label: 'Jogo', icon: 'game-controller-outline' },
  { path: '/profile', label: 'Perfil', icon: 'person-outline' },
];

/** Telas em que a barra não aparece: a de abertura (que só redireciona), o questionário inicial e o jogo, que usa a tela toda. */
const HIDDEN = ['/', '/onboarding', '/game/play'];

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

/** Altura que a barra tira da tela agora; as telas de carregamento usam para centrar o personagem na tela toda. */
export function useTabBarSpace(): number {
  const route = useTabBarVisible();
  const signedIn = useAuth((state) => state.status === 'signedIn');
  const onboarded = useAuth((state) => state.onboarded === true);
  return route && signedIn && onboarded ? TAB_BAR_HEIGHT + (initialWindowMetrics?.insets.bottom ?? 0) : 0;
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
  const gameTab = useRef<View>(null);
  // Nos tutoriais obrigatórios, a barra só responde pelo destaque do próprio tutorial (que a cobre).
  const locked = useGuided() && ['/trail', '/dictionary', '/notebook'].includes(pathname);
  // O tutorial do jogo destaca esta aba a partir de outra tela, então a posição fica registrada.
  const reportGameTab = () => {
    void measureInWindow(gameTab.current).then((rect) => {
      if (rect) useTargets.getState().set('gameTab', rect);
    });
  };

  useEffect(() => {
    const timer = setTimeout(reportGameTab, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, insets.bottom]);

  const current = TABS.find((tab) => pathname === tab.path);
  if (current) last.current = current.path;
  const active = last.current;

  return (
    <View
      pointerEvents={locked ? 'none' : 'auto'}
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
            ref={tab.path === '/game' ? gameTab : undefined}
            collapsable={false}
            onLayout={tab.path === '/game' ? reportGameTab : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={tab.label}
            onPress={() => {
              // O jogo abre com a vinheta, direto na tela do mapa.
              if (tab.path === '/game') {
                if (pathname !== '/game') irisGo(() => router.navigate('/game'));
              } else {
                router.navigate(tab.path);
              }
            }}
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
