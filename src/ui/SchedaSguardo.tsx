import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Sguardo } from '@/lib/checkIn';
import { finestraSguardoDi, sguardoDiOggi } from '@/lib/sguardo';
import { organica as o } from './organica/tokens';
import { TestoEspandibile } from './TestoEspandibile';

// Scheda della luna piena: nessun inserimento, solo l'osservazione e la domanda dell'AI.
// Se lo sguardo non c'è (AI irraggiungibile) la scheda non compare.
export function SchedaSguardo({ adesso }: { adesso: Date }) {
  const [sguardo, setSguardo] = useState<Sguardo | null>(null);

  // Lo sguardo dipende dall'apertura della finestra, non dall'istante: un nuovo adesso non lo richiede.
  const apertura = finestraSguardoDi(adesso)?.apertura ?? null;
  const adessoAttuale = useRef(adesso);
  adessoAttuale.current = adesso;
  useEffect(() => {
    let attivo = true;
    if (!apertura) return;
    sguardoDiOggi(adessoAttuale.current)
      .then(s => attivo && setSguardo(s))
      .catch(() => {});
    return () => {
      attivo = false;
    };
  }, [apertura]);

  if (!sguardo) return null;
  return (
    <View style={styles.scheda}>
      <Text style={styles.titolo}>Luna piena, lo sguardo</Text>
      <TestoEspandibile testo={sguardo.osservazione} style={styles.osservazione}>
        {sguardo.osservazione}
      </TestoEspandibile>
      <Text style={styles.domanda}>{sguardo.domanda}</Text>
    </View>
  );
}

// Solo token organici, come la scheda della semina.
const styles = StyleSheet.create({
  scheda: { paddingBottom: 30 },
  titolo: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 16, paddingBottom: 10 },
  osservazione: { color: o.inchiostro, fontFamily: o.font, fontSize: 15, lineHeight: 24 },
  domanda: { color: o.attenuato, fontFamily: o.medio, fontSize: 15, lineHeight: 24, paddingTop: 12 }
});
