import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { aggiornaSemina, leggiSemina, Semina } from '@/lib/checkIn';
import { MESE_PASSATO, TEMI_SEMINA } from '@/lib/semina';
import { organica as o } from './organica/tokens';

// Attesa dopo l'ultima lettera prima di salvare testo e piano.
const PAUSA_SCRITTURA_MS = 600;

// Scheda della luna nuova: tutto è facoltativo e si salva da sé, senza conferma.
// Testo e piano sono privati: non finiscono mai nei log.
export function SchedaSemina({ apertura }: { apertura: string }) {
  const [semina, setSemina] = useState<Semina>({});
  const [testo, setTesto] = useState('');
  const [piano, setPiano] = useState('');
  const [errore, setErrore] = useState(false);
  // Stato ottimistico: un tocco vale subito, prima della scrittura nel database.
  const attuale = useRef<Semina>({});
  const toccata = useRef(false);
  const montata = useRef(true);
  // I salvataggi vanno in fila: due tocchi rapidi non si sovrascrivono.
  const coda = useRef(Promise.resolve());
  const inSospeso = useRef<Partial<Semina>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrivi = (modifiche: Partial<Semina>) => {
    coda.current = coda.current
      .then(() => aggiornaSemina(apertura, modifiche))
      .then(() => montata.current && setErrore(false))
      .catch(() => montata.current && setErrore(true))
      .then(() => {});
  };

  // Salva subito il testo in sospeso: a fine scrittura, all'uscita in background e alla chiusura della scheda.
  const salvaInSospeso = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (Object.keys(inSospeso.current).length === 0) return;
    scrivi(inSospeso.current);
    inSospeso.current = {};
  };
  const ultimoSalva = useRef(salvaInSospeso);
  ultimoSalva.current = salvaInSospeso;

  useEffect(() => {
    let attivo = true;
    leggiSemina(apertura)
      .then(s => {
        if (!attivo || !s || toccata.current) return;
        attuale.current = s;
        setSemina(s);
        setTesto(s.testo ?? '');
        setPiano(s.piano ?? '');
      })
      .catch(() => {});
    return () => {
      attivo = false;
    };
  }, [apertura]);

  useEffect(() => {
    montata.current = true;
    const sottoscrizione = AppState.addEventListener('change', stato => {
      if (stato !== 'active') ultimoSalva.current();
    });
    return () => {
      sottoscrizione.remove();
      montata.current = false;
      ultimoSalva.current();
    };
  }, []);

  const cambia = (modifiche: Partial<Semina>) => {
    toccata.current = true;
    attuale.current = { ...attuale.current, ...modifiche };
    setSemina(attuale.current);
    scrivi(modifiche);
  };

  const scrivendo = (campo: 'testo' | 'piano', valore: string) => {
    toccata.current = true;
    (campo === 'testo' ? setTesto : setPiano)(valore);
    attuale.current = { ...attuale.current, [campo]: valore };
    inSospeso.current = { ...inSospeso.current, [campo]: valore };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => ultimoSalva.current(), PAUSA_SCRITTURA_MS);
  };

  const scelte = <K extends 'mesePassato' | 'tema'>(campo: K, voci: readonly string[]) => (
    <View style={styles.scelte}>
      {voci.map(v => {
        const attiva = semina[campo] === v;
        return (
          <Pressable
            key={v}
            accessibilityRole="button"
            accessibilityState={{ selected: attiva }}
            onPress={() => cambia({ [campo]: attuale.current[campo] === v ? '' : v })}
            hitSlop={8}
          >
            <Text style={attiva ? styles.attiva : styles.scelta}>{v}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.scheda}>
      <Text style={styles.titolo}>Luna nuova, la semina</Text>
      <Text style={styles.etichetta}>Il mese lunare passato</Text>
      {scelte('mesePassato', MESE_PASSATO)}
      <Text style={styles.etichetta}>Il tema</Text>
      {scelte('tema', TEMI_SEMINA)}
      <Text style={styles.etichetta}>Un testo, se c'è</Text>
      <TextInput
        accessibilityLabel="testo della semina"
        value={testo}
        onChangeText={t => scrivendo('testo', t)}
        onEndEditing={salvaInSospeso}
        multiline
        style={styles.campo}
      />
      <Text style={styles.etichetta}>Un piano, se c'è</Text>
      <TextInput
        accessibilityLabel="piano della semina"
        value={piano}
        onChangeText={t => scrivendo('piano', t)}
        onEndEditing={salvaInSospeso}
        placeholder="quando… allora…"
        placeholderTextColor={o.attenuato}
        style={styles.campo}
      />
      {errore ? <Text style={styles.etichetta}>Non è stato possibile salvare la semina.</Text> : null}
    </View>
  );
}

// Solo token organici: etichette come la navigazione testuale, campi senza card con un filo attenuato.
const styles = StyleSheet.create({
  scheda: { paddingBottom: 30 },
  titolo: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 16, paddingBottom: 4 },
  etichetta: { color: o.attenuato, fontFamily: o.font, fontSize: 13, paddingTop: 14, paddingBottom: 8 },
  scelte: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  scelta: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  attiva: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 13 },
  campo: { color: o.inchiostro, fontFamily: o.font, fontSize: 15, borderBottomWidth: 1, borderBottomColor: o.attenuato, paddingVertical: 8 }
});
