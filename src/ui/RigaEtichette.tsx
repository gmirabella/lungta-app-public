import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Etichetta } from '@/lib/consiglio';
import { organica as o } from './organica/tokens';

// "Come mi sento" e "Dove lo sento" in forma compatta: da chiusa una sola riga con l'etichetta scelta;
// un tocco la apre sul posto con le etichette in una fila che scorre in orizzontale, e si richiude dopo la scelta.
export function RigaEtichette({
  titolo,
  voci,
  scelta,
  onScegli
}: {
  titolo: string;
  voci: Etichetta[];
  scelta?: Etichetta;
  onScegli: (e: Etichetta) => void;
}) {
  const [aperta, setAperta] = useState(false);

  return (
    <View style={styles.riga}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={titolo}
        accessibilityValue={scelta ? { text: scelta.nome } : undefined}
        accessibilityState={{ expanded: aperta }}
        onPress={() => setAperta(a => !a)}
        hitSlop={8}
      >
        <Text numberOfLines={1} style={styles.titolo}>
          {titolo}
          {scelta ? <Text style={styles.attiva}>{` · ${scelta.nome}`}</Text> : null}
        </Text>
      </Pressable>
      {aperta ? (
        <ScrollView testID="fila-etichette" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
          {voci.map(e => {
            const attiva = scelta?.id === e.id;
            return (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityState={{ selected: attiva }}
                onPress={() => {
                  onScegli(e);
                  setAperta(false);
                }}
                hitSlop={8}
              >
                <Text style={attiva ? styles.attiva : styles.voce}>{e.nome}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

// Solo token organici, come la navigazione testuale: scelta in bold e inchiostro, il resto regolare e attenuato.
const styles = StyleSheet.create({
  riga: { paddingTop: 10 },
  titolo: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  fila: { columnGap: 18, paddingTop: 10 },
  voce: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  attiva: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 13 }
});
