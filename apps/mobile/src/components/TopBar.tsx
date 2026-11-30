import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDrawer } from '@/state/drawer';
import { useTheme } from '@/theme/theme';
import { Text } from './Text';

interface Props {
  title?: string;
  /**
   * Mostra o hambúrguer que abre o menu lateral. Nas telas com abas o menu fica na barra
   * inferior; só telas sem barra inferior (como a escolha de áreas) usam o botão aqui.
   */
  showMenu?: boolean;
}

/** Barra superior das telas. */
export function TopBar({ title = 'TecTalk', showMenu = false }: Props) {
  const theme = useTheme();
  const setOpen = useDrawer((state) => state.setOpen);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {showMenu ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Abrir menu"
          hitSlop={12}
          onPress={() => setOpen(true)}
          style={({ pressed }) => ({
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="menu" size={22} color={theme.text} />
        </Pressable>
      ) : null}
      <Text variant="heading">{title}</Text>
    </View>
  );
}
