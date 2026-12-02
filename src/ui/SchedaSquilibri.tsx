import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { leggiSquilibri, rispondiSquilibri } from '@/lib/checkIn';
import type { DomandaSquilibrio, RispostaSquilibrio } from '@/lib/squilibri';
import { organica as o } from './organica/tokens';

// Scheda del giorno 8: una risposta per domanda, con un tocco; si salva da sé, senza conferma.
// Le risposte sono private: non finiscono mai nei log.
export function SchedaSquilibri({ apertura, domande }: { apertura: string; domande: DomandaSquilibrio[] }) {
  // Testo della risposta scelta per ogni domanda.
  const [scelte, setScelte] = useState<Record<string, string>>({});
  const [errore, setErrore] = useState(false);
  // Stato ottimistico: un tocco vale subito, prima della scrittura nel database.
  const attuale = useRef<Record<string, string>>({});
  const toccata = useRef(false);
  const montata = useRef(true);
  // I salvataggi vanno in fila: due tocchi rapidi non si sovrascrivono.
  const coda = useRef(Promise.resolve());

  useEffect(() => {
    let attivo = true;
    leggiSquilibri(apertura)
      .then(risposte => {
        if (!attivo || !risposte || toccata.current) return;
        attuale.current = Object.fromEntries(risposte.map(r => [r.domandaId, r.risposta]));
        setScelte(attuale.current);
      })
      .catch(() => {});
    return () => {
      attivo = false;
    };
  }, [apertura]);

  useEffect(() => {
    montata.current = true;
    return () => {
      montata.current = false;
    };
  }, []);

  const tocca = (domandaId: string, risposta: RispostaSquilibrio) => {
    toccata.current = true;
    const togli = attuale.current[domandaId] === risposta.testo;
    const { [domandaId]: _, ...altre } = attuale.current;
    attuale.current = togli ? altre : { ...altre, [domandaId]: risposta.testo };
    setScelte(attuale.current);
    coda.current = coda.current
      .then(() => rispondiSquilibri(apertura, domandaId, togli ? null : risposta))
      .then(() => montata.current && setErrore(false))
      .catch(() => montata.current && setErrore(true))
      .then(() => {});
  };

  return (
    <View style={styles.scheda}>
      <Text style={styles.titolo}>8° giorno, gli squilibri</Text>
      {domande.map(d => (
        <View key={d.id}>
          <Text style={styles.etichetta}>{d.testo}</Text>
          <View style={styles.scelte}>
            {d.risposte.map(r => {
              const attiva = scelte[d.id] === r.testo;
              return (
                <Pressable
                  key={r.testo}
                  accessibilityRole="button"
                  accessibilityState={{ selected: attiva }}
                  onPress={() => tocca(d.id, r)}
                  hitSlop={8}
                >
                  <Text style={attiva ? styles.attiva : styles.scelta}>{r.testo}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {errore ? <Text style={styles.etichetta}>Non è stato possibile salvare le risposte.</Text> : null}
    </View>
  );
}

// Solo token organici, come la scheda della semina: etichette come la navigazione testuale.
const styles = StyleSheet.create({
  scheda: { paddingBottom: 30 },
  titolo: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 16, paddingBottom: 4 },
  etichetta: { color: o.attenuato, fontFamily: o.font, fontSize: 13, paddingTop: 14, paddingBottom: 8 },
  scelte: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  scelta: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  attiva: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 13 }
});
