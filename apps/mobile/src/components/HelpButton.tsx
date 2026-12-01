import { useState } from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { TourSlide } from '@/lib/tour-content';
import { useGuided } from '@/lib/tour';
import { useTheme } from '@/theme/theme';
import { IntroTour } from './IntroTour';

/** Botão "?" que reabre a explicação da tela. Só existe depois dos tutoriais obrigatórios da primeira vez. */
export function HelpButton({ slides }: { slides: TourSlide[] }) {
  const theme = useTheme();
  const guided = useGuided();
  const [open, setOpen] = useState(false);
  if (guided) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajuda"
        hitSlop={12}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Ionicons name="help" size={20} color={theme.primary} />
      </Pressable>
      <IntroTour visible={open} slides={slides} onClose={() => setOpen(false)} />
    </>
  );
}
