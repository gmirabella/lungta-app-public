import { createContext, ReactNode, useContext } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grana } from '../Grana';
import { useTema } from '../tema';
import { scalaOverscroll, spostamentoParallasse } from './parallasse';
import { useSchermoCompatto } from '../useSchermoCompatto';

const Scorrimento = createContext<SharedValue<number> | null>(null);

export function useScorrimento(): SharedValue<number> {
  const scrollY = useContext(Scorrimento);
  if (!scrollY) throw new Error('useScorrimento va usato dentro SchermoMovimento');
  return scrollY;
}

// Come Schermo, ma lo scorrimento è condiviso sul thread UI: i livelli si muovono senza re-render.
export function SchermoMovimento({ children, testata }: { children: ReactNode; testata?: ReactNode }) {
  const { compatto } = useSchermoCompatto();
  const tema = useTema();
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const alloScorrere = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  return (
    <Scorrimento.Provider value={scrollY}>
      <View style={[styles.radice, { backgroundColor: tema.fondo }]}>
        <Animated.ScrollView
          onScroll={alloScorrere}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          style={styles.radice}
          contentContainerStyle={{ flexGrow: 1, paddingTop: testata ? 0 : insets.top + (compatto ? 8 : 28), paddingBottom: insets.bottom + (compatto ? 16 : 32) }}
        >
          {testata}
          <View style={[styles.contenuto, compatto && { paddingHorizontal: 18 }]}>{children}</View>
        </Animated.ScrollView>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Grana />
        </View>
      </View>
    </Scorrimento.Provider>
  );
}

// Un livello che scorre più lento del contenuto; con `cresce` si ingrandisce nel rimbalzo in alto.
export function Livello({ fattore, cresce, children, style }: { fattore: number; cresce?: boolean; children: ReactNode; style?: ViewStyle }) {
  const scrollY = useScorrimento();
  const stile = useAnimatedStyle(() => ({
    transform: [
      { translateY: spostamentoParallasse(scrollY.value, fattore) },
      { scale: cresce ? scalaOverscroll(scrollY.value) : 1 }
    ]
  }));
  return <Animated.View style={[style, stile]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  radice: { flex: 1 },
  contenuto: { paddingHorizontal: 24 }
});
