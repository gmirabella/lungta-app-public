import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Misure logiche, non pixel fisici o nomi di dispositivo: funziona anche con zoom e multi-window.
export function useSchermoCompatto() {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const altezza = height - insets.top - insets.bottom;
  const compatto = altezza < 600 || altezza / width <= 1.35;
  return {
    compatto,
    margine: compatto ? 18 : 26,
    testataAffiancata: compatto && width / fontScale >= 320,
    altezzaTab: compatto ? Math.max(60, Math.ceil(32 * fontScale + 18)) : 96,
  };
}
