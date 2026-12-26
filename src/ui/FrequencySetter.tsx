import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Galassia } from './Galassia';
import { PulsanteSintonia } from './PulsanteSintonia';
import { organica as o } from './organica/tokens';
import type { Etichetta } from '@/lib/consiglio';

export interface FrequencySetterProps {
  stati: Etichetta[];
  zone: Etichetta[];
  scelte: { stati: Etichetta[]; zone: Etichetta[] };
  onAlterna: (tipo: 'stati' | 'zone', etichetta: Etichetta) => void;
  onConferma: () => void;
  pendente?: boolean;
  modificata?: boolean;
  confermata?: boolean;
  testoConferma?: string;
  descrizioneStato?: string;
  mostraSfera?: boolean;
  onSalta?: () => void;
}

export function FrequencySetter({ stati, zone, scelte, onAlterna, onConferma, pendente = false, modificata, confermata, testoConferma = 'Conferma la sintonia', descrizioneStato, mostraSfera = true, onSalta }: FrequencySetterProps) {
  return <View style={styles.radice}>
    <Text accessibilityRole="header" style={styles.titolo}>Come mi sento</Text>
    {mostraSfera && <Galassia stati={scelte.stati.map(e => e.id)} />}
    <ScrollView horizontal testID="sensazioni" accessibilityLabel="Sensazioni" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
      {stati.map(e => <PulsanteSintonia key={e.id} e={e} scelta={scelte.stati.some(s => s.id === e.id)} onPress={() => onAlterna('stati', e)} />)}
    </ScrollView>
    {zone.length > 0 && <View style={styles.zone}>
      <Text accessibilityRole="header" style={styles.sottotitolo}>Dove lo sento</Text>
      <ScrollView horizontal accessibilityLabel="Zone del corpo" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>
        {zone.map(e => <PulsanteSintonia key={e.id} e={e} discreta scelta={scelte.zone.some(s => s.id === e.id)} onPress={() => onAlterna('zone', e)} />)}
      </ScrollView>
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel={testoConferma} accessibilityState={{ disabled: pendente, busy: pendente }} disabled={pendente} onPress={onConferma} style={({ pressed }) => [styles.conferma, { opacity: pendente ? 0.5 : pressed ? 0.7 : 1 }]}>
      <Text style={styles.testoConferma}>{testoConferma}</Text>
    </Pressable>
    {onSalta && <Pressable accessibilityRole="button" accessibilityLabel="Salta" disabled={pendente} onPress={onSalta} style={styles.salta}><Text style={styles.testoSalta}>Salta</Text></Pressable>}
    <Text accessibilityLiveRegion="polite" style={styles.stato}>{descrizioneStato ?? (pendente ? 'Preparo le proposte…' : modificata ? 'Sintonia da confermare' : confermata ? 'Sintonia confermata' : zone.length > 0 ? 'Puoi scegliere più sensazioni e zone.' : 'Puoi scegliere più sensazioni.')}</Text>
  </View>;
}

const styles = StyleSheet.create({
  radice: { paddingTop: 30, paddingBottom: 12 },
  titolo: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  fila: { columnGap: 10, paddingHorizontal: 4, paddingRight: 12, paddingVertical: 6, marginTop: 10 },
  zone: { marginTop: 22 },
  sottotitolo: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 17, lineHeight: 25 },
  conferma: { minHeight: 52, marginTop: 25, paddingHorizontal: 18, paddingVertical: 13, justifyContent: 'center', alignItems: 'center', backgroundColor: o.inchiostro, borderTopLeftRadius: 25, borderTopRightRadius: 30, borderBottomRightRadius: 24, borderBottomLeftRadius: 29 },
  testoConferma: { color: o.blu, fontFamily: o.titolo, fontSize: 16, lineHeight: 24 },
  salta: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  testoSalta: { color: o.attenuato, fontFamily: o.font, fontSize: 15, lineHeight: 22 },
  stato: { minHeight: 20, marginTop: 10, textAlign: 'center', color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 }
});
