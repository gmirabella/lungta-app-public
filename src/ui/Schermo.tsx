import { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Grana } from './Grana';
import { useTema } from './tema';

export function Schermo({ children, testata }: { children: ReactNode; testata?: ReactNode }) {
  const tema = useTema();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.radice, { backgroundColor: tema.fondo }]}>
      <Grana />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingTop: testata ? 0 : insets.top + 28, paddingBottom: insets.bottom + 32 }}>
        {testata}
        <View style={[styles.contenuto, testata ? styles.dopoTestata : null]}>{children}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  radice: { flex: 1 },
  contenuto: { paddingHorizontal: 24 },
  dopoTestata: { paddingTop: 8 }
});
