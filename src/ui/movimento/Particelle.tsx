import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming
} from 'react-native-reanimated';
import { useTema } from '../tema';
import { MOVIMENTO } from './costanti';
import { generaParticelle, Particella } from './campoParticelle';

const Granello = memo(function Granello({ p, colore, fermo, soffio }: { p: Particella; colore: string; fermo: boolean; soffio?: SharedValue<number> }) {
  const ciclo = useSharedValue(fermo ? 0.5 : 0);
  useEffect(() => {
    if (fermo) return;
    ciclo.value = withDelay(p.ritardo, withRepeat(withTiming(1, { duration: p.durata, easing: Easing.linear }), -1, false));
  }, [ciclo, fermo, p.durata, p.ritardo]);
  const { deriva, raggioInterno } = MOVIMENTO.particelle;
  const versoX = p.x / raggioInterno;
  const versoY = p.y / raggioInterno;
  const stile = useAnimatedStyle(() => {
    const s = soffio ? soffio.value * MOVIMENTO.particelle.soffio : 0;
    return {
      opacity: p.opacita * Math.sin(Math.PI * ciclo.value),
      transform: [{ translateX: p.x + versoX * s }, { translateY: p.y - deriva * ciclo.value + versoY * s }]
    };
  });
  return (
    <Animated.View
      testID="particella"
      style={[styles.granello, { width: p.dimensione, height: p.dimensione, borderRadius: p.dimensione / 2, backgroundColor: colore }, stile]}
    />
  );
});

// Pulviscolo lento attorno alla luna. Con "riduci movimento" attivo resta fermo.
export function Particelle({ seme, soffio }: { seme: number; soffio?: SharedValue<number> }) {
  const tema = useTema();
  const fermo = useReducedMotion();
  const particelle = useMemo(() => generaParticelle(seme), [seme]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.centro}>
      {particelle.map((p, i) => (
        <Granello key={i} p={p} colore={tema.lunaLuce} fermo={fermo} soffio={soffio} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  granello: { position: 'absolute' }
});
