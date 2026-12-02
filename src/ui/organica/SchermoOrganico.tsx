import { ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import { Fondale, useMondo } from './Mondo';
import { organica as o } from './tokens';

export function SchermoOrganico({ children, pagina, timer = false, azioneDestra }: { children: ReactNode; pagina: 'Oggi' | 'Pratica'; timer?: boolean; azioneDestra?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const mondo = useMondo();
  const locale = useSharedValue(0);
  const scroll = mondo?.scroll ?? locale;
  const setTimer = mondo?.setTimer;
  useEffect(() => { if (pagina === 'Pratica') setTimer?.(timer); return () => { if (pagina === 'Pratica') setTimer?.(false); }; }, [timer, pagina, setTimer]);
  const onScroll = useAnimatedScrollHandler(e => { scroll.set(e.contentOffset.y); });
  return <View style={styles.radice}>
    {!mondo && <Fondale scena={timer ? 'quiete' : pagina === 'Oggi' ? 'oggi' : 'pratica'} scroll={scroll} />}
    <Animated.ScrollView key={timer ? 'timer' : 'scelta'} onScroll={onScroll} scrollEventThrottle={16} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.contenuto, { paddingTop: insets.top + 22, paddingBottom: timer ? insets.bottom + 40 : 28 }]}>
      <View style={styles.marca}><Text style={styles.nome}>Lung-ta</Text><View style={styles.destra}><Text style={styles.pagina}>{pagina}</Text>{azioneDestra}</View></View>
      {children}
    </Animated.ScrollView>
  </View>;
}
export function AccessoImpostazioni({ onPress }: { onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onPress} hitSlop={4} style={styles.accesso}>
    <Svg width={22} height={22} viewBox="0 0 24 24" accessible={false}>
      <Line x1={3} y1={6} x2={21} y2={6} stroke={o.inchiostro} strokeWidth={1.7} strokeLinecap="round" />
      <Line x1={3} y1={12} x2={21} y2={12} stroke={o.inchiostro} strokeWidth={1.7} strokeLinecap="round" />
      <Line x1={3} y1={18} x2={21} y2={18} stroke={o.inchiostro} strokeWidth={1.7} strokeLinecap="round" />
      <Circle cx={8} cy={6} r={2.5} fill={o.blu} stroke={o.inchiostro} strokeWidth={1.7} />
      <Circle cx={16} cy={12} r={2.5} fill={o.blu} stroke={o.inchiostro} strokeWidth={1.7} />
      <Circle cx={10} cy={18} r={2.5} fill={o.blu} stroke={o.inchiostro} strokeWidth={1.7} />
    </Svg>
  </Pressable>;
}

const styles = StyleSheet.create({
  destra: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accesso: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  radice: { flex: 1 }, contenuto: { flexGrow: 1, paddingHorizontal: 26 },
  marca: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 20 },
  nome: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 20, lineHeight: 30, letterSpacing: -0.6, includeFontPadding: false },
  pagina: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 }
});
