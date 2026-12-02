import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import type { LetturaGiorno } from '@/lib/letturaGiorno';
import { organica as o } from './organica/tokens';

export function LetturaOggi({ lettura }: { lettura: LetturaGiorno }) {
  const [aperta, setAperta] = useState(false);
  const frasi = lettura.testo.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
  const parole = frasi.split(/\s+/);
  const anteprima = parole.length > 65 ? `${parole.slice(0, 65).join(' ')}…` : frasi;
  const fonti = Array.from(new Map(lettura.fonti.map(fonte => [fonte.url, fonte])).values());

  return <Animated.View layout={LinearTransition.duration(180).reduceMotion(ReduceMotion.System)}>
    {!lettura.sintesi && <Text style={styles.nota}>Anteprima</Text>}
    <Text selectable style={styles.sintesi}>{lettura.sintesi ?? anteprima}</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: aperta }}
      accessibilityLabel={aperta ? 'Chiudi approfondimento' : 'Vuoi approfondire?'}
      onPress={() => setAperta(valore => !valore)} style={styles.apertura}>
      <Text style={styles.comando}>{aperta ? 'Chiudi approfondimento' : 'Vuoi approfondire?'}</Text>
      <Text accessible={false} style={styles.segno}>{aperta ? '-' : '+'}</Text>
    </Pressable>
    {aperta && <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={styles.dettaglio}>
      {lettura.testo.split(/\n\s*\n/).filter(Boolean).map((paragrafo, indice) =>
        <Text key={indice} selectable style={styles.testo}>{paragrafo}</Text>)}
      {fonti.length > 0 && <View style={styles.fonti}>{fonti.map((fonte, indice) =>
        <Pressable key={fonte.url} accessibilityRole="link" accessibilityLabel={`Fonte ${indice + 1}: ${new URL(fonte.url).hostname}`}
          onPress={() => { void Linking.openURL(fonte.url).catch(() => {}); }} style={styles.fonte}>
          <Text style={styles.nota}>{`Fonte ${indice + 1}`}</Text>
        </Pressable>)}</View>}
    </Animated.View>}
  </Animated.View>;
}

const styles = StyleSheet.create({
  sintesi: { color: o.inchiostro, fontFamily: o.medio, fontSize: 17, lineHeight: 27 },
  apertura: { minHeight: 48, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 14, paddingVertical: 10 },
  comando: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 14, lineHeight: 22, flexShrink: 1 },
  segno: { color: o.inchiostro, fontFamily: o.font, fontSize: 21, lineHeight: 26, width: 20, textAlign: 'center' },
  dettaglio: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: o.attenuato, paddingTop: 16, gap: 14 },
  testo: { color: o.inchiostro, fontFamily: o.font, fontSize: 16, lineHeight: 26 },
  nota: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 },
  fonti: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  fonte: { minHeight: 48, justifyContent: 'center' }
});