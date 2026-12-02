import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { puntoSolare } from '@/lib/astronomia';
import { CALENDARI_KB, giornoSpeciale, navaratri, testoPuntoSolare } from '@/lib/calendario';
import { Corpo } from './Testi';
import { font } from './tema';

export function Saluto({ adesso, giornoLunare }: { adesso: Date; giornoLunare: number }) {
  const speciale = useMemo(() => giornoSpeciale(adesso, giornoLunare, CALENDARI_KB), [adesso, giornoLunare]);
  const periodo = useMemo(() => navaratri(adesso, CALENDARI_KB), [adesso]);
  const solare = useMemo(() => testoPuntoSolare(puntoSolare(adesso)), [adesso]);

  return (
    <View style={styles.saluto}>
      {speciale ? (
        <View testID="giorno-speciale">
          <Corpo style={styles.speciale}>{speciale.nome}</Corpo>
        </View>
      ) : null}
      {periodo ? <Corpo attenuato style={styles.riga}>{periodo.nome}</Corpo> : null}
      <Corpo attenuato style={styles.riga}>{solare}</Corpo>
    </View>
  );
}

const styles = StyleSheet.create({
  saluto: { alignItems: 'center', gap: 2, marginBottom: 8 },
  speciale: { fontFamily: font.sansMedio, textAlign: 'center' },
  riga: { fontSize: 15, lineHeight: 24, textAlign: 'center' }
});
