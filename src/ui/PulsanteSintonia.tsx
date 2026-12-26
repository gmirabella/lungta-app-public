import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSchermoCompatto } from './useSchermoCompatto';
import type { Etichetta } from '@/lib/consiglio';
import { organica as o } from './organica/tokens';
import { profiloPulsante } from './sintonia/formePulsanti';

const INCHIOSTRO = '#10234a';
const SPENTO = 'rgba(248, 240, 224, 0.14)';

// Pillola della scena Spline. Da scelta il colore è pieno, non al 70%: il testo resta leggibile (almeno 4,5:1).
export function PulsanteSintonia({ e, scelta, discreta = false, onPress }: {
  e: Etichetta; scelta: boolean; discreta?: boolean; onPress: () => void;
}) {
  const ridotto = useReducedMotion();
  const { compatto, margine } = useSchermoCompatto();
  const { width } = useWindowDimensions();
  const impulso = useSharedValue(1);
  const colore = discreta ? o.inchiostro : profiloPulsante(e.id).colore;
  const pulsa = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.1 * Math.sin(Math.PI * impulso.get()) }] }));
  return <Animated.View style={pulsa}>
    <Pressable accessibilityRole="button" accessibilityLabel={e.nome} accessibilityState={{ selected: scelta }}
      onPress={() => {
        if (!ridotto) { impulso.set(0); impulso.set(withTiming(1, { duration: 320, easing: Easing.linear })); }
        onPress();
      }}
      style={[styles.pillola, compatto && { minWidth: 112, paddingHorizontal: 16, maxWidth: Math.max(120, width - 2 * margine - 12) }, { backgroundColor: scelta ? colore : SPENTO }]}>
      {scelta && <Svg width={14} height={14} viewBox="0 0 16 16" accessible={false}><Path d="M3 8l3 3 7-7" fill="none" stroke={INCHIOSTRO} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>}
      <Text style={[styles.testo, { color: scelta ? INCHIOSTRO : o.inchiostro }]}>{e.nome}</Text>
    </Pressable>
  </Animated.View>;
}

const styles = StyleSheet.create({
  pillola: { minWidth: 132, minHeight: 48, borderRadius: 24, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  testo: { fontFamily: o.medio, fontSize: 15, lineHeight: 22, flexShrink: 1 }
});
