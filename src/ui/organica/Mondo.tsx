import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import fondali from './fondali.json';
import { organica as o } from './tokens';

type Scena = 'oggi' | 'pratica' | 'quiete';
const Contesto = createContext<{
  scroll: SharedValue<number>; setTimer: (attivo: boolean) => void;
} | null>(null);
export const useMondo = () => useContext(Contesto);

function Piano({ xml, profondita, scroll }: { xml: string; profondita: number; scroll: SharedValue<number> }) {
  const ridotto = useReducedMotion();
  const stile = useAnimatedStyle(() => ({ transform: [{ translateY: ridotto ? 0 : -Math.max(-1, Math.min(1, scroll.get() / 500)) * o.parallasse * profondita }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, stile]}><SvgXml xml={xml} width="100%" height="100%" /></Animated.View>;
}

export function Fondale({ scena, scroll }: { scena: Scena; scroll: SharedValue<number> }) {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.fondo]}>
    {scena !== 'quiete' && <View style={styles.mondo}>{fondali[scena].map((p, i) => <Piano key={`${scena}-${i}`} {...p} scroll={scroll} />)}</View>}
    <Image source={require('./grana.png')} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grana]} />
  </View>;
}

// Un solo disegno sotto schermata e tab bar: nessuna giuntura fra i due fondali.
export function MondoApp({ percorso, children }: { percorso: string; children: (timer: boolean) => ReactNode }) {
  const [timer, setTimer] = useState(false);
  const scroll = useSharedValue(0);
  const pratica = percorso === '/pratica';
  useEffect(() => { scroll.set(0); }, [percorso, scroll]);
  const scena = pratica ? (timer ? 'quiete' : 'pratica') : percorso === '/' ? 'oggi' : 'quiete';
  return <Contesto.Provider value={{ scroll, setTimer }}><View style={styles.radice}>
    <Fondale scena={scena} scroll={scroll} />
    {children(pratica && timer)}
  </View></Contesto.Provider>;
}
const styles = StyleSheet.create({
  radice: { flex: 1, backgroundColor: o.blu }, fondo: { overflow: 'hidden' },
  mondo: { position: 'absolute', top: -26, left: -26, right: -26, bottom: -26 },
  grana: { width: '100%', height: '100%', opacity: o.grana }
});
