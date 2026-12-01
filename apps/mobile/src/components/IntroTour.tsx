import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useViewport } from '@/lib/viewport';
import type { TourSlide } from '@/lib/tour-content';
import { TourCard } from './TourCard';

interface Props {
  visible: boolean;
  slides: TourSlide[];
  onClose: () => void;
}

/** Pop-up central com páginas que se passam para o lado e bolinhas de posição. */
export function IntroTour({ visible, slides, onClose }: Props) {
  // A chave muda a cada abertura para o cartão sempre recomeçar na primeira página.
  const [opened, setOpened] = useState(0);
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpened((n) => n + 1);
  }
  const { offsetX } = useViewport();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000000A6', justifyContent: 'center', padding: 24, paddingHorizontal: 24 + offsetX }}>
        <TourCard key={opened} slides={slides} onClose={onClose} />
      </View>
    </Modal>
  );
}
