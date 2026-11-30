import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useDrawer } from '@/state/drawer';
import { useTheme } from '@/theme/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (name: IconName) =>
  ({ color, size }: { color: string; size: number }) => <Ionicons name={name} color={color} size={size} />;

export default function TabsLayout() {
  const theme = useTheme();
  const setDrawerOpen = useDrawer((state) => state.setOpen);

  return (
    <Tabs
      initialRouteName="trail"
      // A barra é a do app inteiro (AppTabBar, em _layout.tsx); a das abas fica desligada.
      tabBar={() => null}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
        tabBarLabelStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Tabs.Screen name="trail" options={{ title: 'Trilha', tabBarIcon: icon('map-outline') }} />
      <Tabs.Screen name="practice" options={{ title: 'Prática', tabBarIcon: icon('shuffle-outline') }} />
      <Tabs.Screen name="review" options={{ title: 'Revisão', tabBarIcon: icon('repeat-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('person-outline') }} />
      {/* Não é uma tela: tocar aqui só abre o menu lateral e a aba atual continua selecionada. */}
      <Tabs.Screen
        name="menu"
        options={{ title: 'Menu', tabBarIcon: icon('menu-outline'), tabBarAccessibilityLabel: 'Abrir menu' }}
        listeners={{
          tabPress: (event) => {
            event.preventDefault();
            setDrawerOpen(true);
          },
        }}
      />
    </Tabs>
  );
}
