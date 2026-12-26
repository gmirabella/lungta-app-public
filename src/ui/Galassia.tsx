import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useFocusEffect } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { scenaSfera } from './sintonia/sfera';
import { avviaSfera, type MotoreSfera } from './sintonia/motoreSfera';
import type { OpzioniGalassia } from './sintonia/motoreGalassia';

interface Misure { larghezza: number; altezza: number }
interface StatoGalassia extends OpzioniGalassia { stati: string[]; attiva: boolean }

export function Galassia({ stati, pausa = false, altezza }: { stati: string[]; pausa?: boolean; altezza?: number }) {
  const ridottoIniziale = useReducedMotion();
  const [ridotto, setRidotto] = useState(ridottoIniziale);
  const [sospesa, setSospesa] = useState(AppState.currentState !== 'active');
  const [attiva, setAttiva] = useState(true);
  const [disponibile, setDisponibile] = useState(true);
  const gl = useRef<ExpoWebGLRenderingContext | null>(null);
  const misure = useRef<Misure>({ larghezza: 0, altezza: 0 });
  const motore = useRef<MotoreSfera | null>(null);
  const chiaveMotore = useRef('');
  const stato = useRef<StatoGalassia>({ stati, pausa, ridotto, sospesa, attiva });
  stato.current = { stati, pausa, ridotto, sospesa, attiva };
  const chiave = [...new Set(stati)].sort().join(',');

  useFocusEffect(useCallback(() => {
    setAttiva(true);
    return () => setAttiva(false);
  }, []));

  useEffect(() => {
    const accessibilita = AccessibilityInfo.addEventListener('reduceMotionChanged', setRidotto);
    const app = AppState.addEventListener('change', s => setSospesa(s !== 'active'));
    return () => { accessibilita.remove(); app.remove(); };
  }, []);

  const inizializza = () => {
    const misura = misure.current;
    if (!gl.current || misura.larghezza <= 0 || misura.altezza <= 0 || motore.current) return;
    const corrente = stato.current;
    const ids = [...new Set(corrente.stati)].sort();
    const nuovo = avviaSfera(gl.current, misura, scenaSfera(ids), {
      pausa: corrente.pausa || !corrente.attiva,
      ridotto: corrente.ridotto,
      sospesa: corrente.sospesa
    }, {
      adesso: () => performance.now(),
      fotogramma: callback => requestAnimationFrame(callback)
    });
    if (!nuovo) {
      setDisponibile(false);
      return;
    }
    motore.current = nuovo;
    chiaveMotore.current = ids.join(',');
  };

  useEffect(() => {
    if (!motore.current || chiave === chiaveMotore.current) return;
    motore.current.imposta(scenaSfera(chiave ? chiave.split(',') : []));
    chiaveMotore.current = chiave;
  }, [chiave]);

  useEffect(() => {
    motore.current?.opzioni({ pausa: pausa || !attiva, ridotto, sospesa });
    if (!attiva) {
      motore.current?.ferma();
      motore.current = null;
      gl.current = null;
    }
  }, [pausa, ridotto, sospesa, attiva]);

  useEffect(() => () => {
    motore.current?.ferma();
    motore.current = null;
  }, []);

  if (!disponibile) return null;
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.riquadro, altezza !== undefined && { height: altezza }]}
    onLayout={e => {
      misure.current = { larghezza: e.nativeEvent.layout.width, altezza: e.nativeEvent.layout.height };
      inizializza();
    }}>
    {attiva && <GLView style={styles.vista} msaaSamples={0} onContextCreate={contesto => {
      motore.current?.ferma();
      motore.current = null;
      gl.current = contesto;
      inizializza();
    }} />}
  </View>;
}

const styles = StyleSheet.create({
  riquadro: { height: 256, marginHorizontal: -26 },
  vista: { flex: 1, backgroundColor: 'transparent' }
});
