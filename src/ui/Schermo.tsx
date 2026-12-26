import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grana } from './Grana';
import { useTema } from './tema';
import { useSchermoCompatto } from './useSchermoCompatto';

export function Schermo({ children, testata }: { children: ReactNode; testata?: ReactNode }) {
  const { compatto } = useSchermoCompatto();
  const tema = useTema();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.radice, { backgroundColor: tema.fondo }]}>
      <Grana />
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: testata ? 0 : insets.top + (compatto ? 8 : 28), paddingBottom: insets.bottom + (compatto ? 16 : 32) }}>
        {testata}
        <View style={[styles.contenuto, testata ? styles.dopoTestata : null, compatto && { paddingHorizontal: 18 }]}>{children}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  radice: { flex: 1 },
  contenuto: { paddingHorizontal: 24 },
  dopoTestata: { paddingTop: 8 }
});
