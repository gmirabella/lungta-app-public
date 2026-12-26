import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { ReactNode, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import type { Scheda } from '@/lib/archivio';
import { linkWeb } from '@/lib/pratichePersonali';
import { avviabile, avvioScheda, fonteScheda, passiScheda, sezioniScheda, testataScheda, type PassoScheda, type Sezione } from '@/lib/scheda';
import { IconaFamiglia } from './IconaFamiglia';
import { Azione } from './organica/Azione';
import { organica as o } from './organica/tokens';

// La scheda come pagina: testata, avvio del timer, contenuti per sezione e fonte in fondo.
// Composta solo con Azione e i token del prototipo Flusso, come Oggi e Pratica.
export function PaginaScheda({ scheda, onAvvia, onPreset, onLink, sotto }: {
  scheda: Scheda; onAvvia: () => void; onPreset: () => void; onLink: (url: string) => void; sotto?: ReactNode;
}) {
  const t = testataScheda(scheda);
  const avvio = avvioScheda(scheda);
  const fonte = fonteScheda(scheda);
  const link = typeof scheda.link === 'string' && linkWeb(scheda.link) ? scheda.link : null;
  return <View style={styles.pagina}>
    <View style={styles.famiglia}>
      <IconaFamiglia id={`famiglia-${t.famiglia}`} size={44} coloriOriginali />
      {t.nomeFamiglia ? <Text style={styles.etichetta}>{t.nomeFamiglia}</Text> : null}
    </View>
    <Text accessibilityRole="header" style={styles.titolo}>{scheda.nome}</Text>
    {t.altriNomi ? <Text style={styles.altriNomi}>{t.altriNomi}</Text> : null}
    {t.tradizione ? <Text style={[styles.etichetta, styles.tradizione]}>{t.tradizione}</Text> : null}
    {t.durata ? <Text style={styles.durata}>{t.durata}</Text> : null}
    {t.avvisi.map(a => <Text key={a} style={styles.corpo}>{a}</Text>)}

    {avviabile(scheda) && <View style={styles.avvio}>
      <Azione testo={avvio.azione} onPress={onAvvia} />
      <Text style={styles.spiegazione}>{avvio.spiegazione}</Text>
      <Pressable accessibilityRole="button" onPress={onPreset} style={styles.secondaria}><Text style={styles.link}>Un preset da questa scheda</Text></Pressable>
      {sotto}
    </View>}

    {sezioniScheda(scheda).map(s => <SezioneScheda key={`${scheda.id}:${s.titolo}`} sezione={s} passi={s.stile === 'passi' ? passiScheda(scheda) : []} />)}

    <View style={styles.fonte}>
      <Text style={styles.spiegazione}>Fonte</Text>
      <Text selectable style={styles.spiegazione}>{fonte.testo}</Text>
      {fonte.url ? <Pressable accessibilityRole="link" onPress={() => onLink(fonte.url as string)}><Text style={styles.link}>La fonte online ↗</Text></Pressable> : null}
      {link ? <Pressable accessibilityRole="link" onPress={() => onLink(link)}><Text style={styles.link}>Il contenuto originale ↗</Text></Pressable> : null}
    </View>
  </View>;
}

function SezioneScheda({ sezione: s, passi }: { sezione: Sezione; passi: PassoScheda[] }) {
  const [aperta, setAperta] = useState(false);
  const secondaria = s.titolo === 'Dalla tradizione';
  return <Animated.View layout={LinearTransition.duration(180).reduceMotion(ReduceMotion.System)} style={styles.sezione}>
    {secondaria ? <Pressable accessibilityRole="button" accessibilityLabel={s.titolo}
      accessibilityState={{ expanded: aperta }} onPress={() => setAperta(!aperta)} style={styles.intestazioneEspandibile}>
      <Text style={styles.titoloSezione}>{s.titolo}</Text>
      <Text accessible={false} importantForAccessibility="no" style={styles.segno}>{aperta ? '-' : '+'}</Text>
    </Pressable> : <Text accessibilityRole="header" style={styles.titoloSezione}>{s.titolo}</Text>}
    {(!secondaria || aperta) && <Animated.View entering={secondaria ? FadeIn.duration(180).reduceMotion(ReduceMotion.System) : undefined} style={styles.contenutoSezione}>
      {s.stile === 'passi' ? passi.map((passo, indice) => <PassoNumerato key={indice} passo={passo} numero={indice + 1} />)
        : s.righe.flatMap((r, i) => r.split(/\n\s*\n/).map((paragrafo, indice) => <Text key={`${i}:${indice}`} selectable style={s.stile === 'mantra' ? styles.mantra : styles.corpo}>{paragrafo}</Text>))}
      {s.note?.map(n => <Text key={n} selectable style={styles.spiegazione}>{n}</Text>)}
    </Animated.View>}
  </Animated.View>;
}

function PassoNumerato({ passo, numero }: { passo: PassoScheda; numero: number }) {
  const [aperta, setAperta] = useState(true);
  return <Animated.View layout={LinearTransition.duration(180).reduceMotion(ReduceMotion.System)} style={styles.passo}>
    <Text style={styles.numero}>{numero}</Text>
    <View style={styles.testoPasso}>
      {passo.nota ? <Pressable accessibilityRole="button" accessibilityLabel={`Dettaglio del passo ${numero}: ${passo.nome}`}
        accessibilityState={{ expanded: aperta }} onPress={() => setAperta(!aperta)} style={styles.intestazioneEspandibile}>
        <Text style={styles.nomePasso}>{passo.nome}</Text>
        <Text accessible={false} importantForAccessibility="no" style={styles.segno}>{aperta ? '-' : '+'}</Text>
      </Pressable> : <Text selectable style={styles.nomePasso}>{passo.nome}</Text>}
      {aperta && passo.nota ? <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={styles.contenutoSezione}>
        {passo.nota.split(/\n\s*\n/).map((paragrafo, indice) => <Text key={indice} selectable style={styles.corpo}>{paragrafo}</Text>)}
      </Animated.View> : null}
    </View>
  </Animated.View>;
}
const styles = StyleSheet.create({
  pagina: { paddingTop: 8 },
  famiglia: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14 },
  etichetta: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20, flexShrink: 1 },
  titolo: { fontFamily: o.titolo, color: o.inchiostro, fontSize: 32, lineHeight: 39, letterSpacing: 0, includeFontPadding: false },
  tradizione: { paddingTop: 8 },
  altriNomi: { color: o.attenuato, fontFamily: o.font, fontSize: 15, lineHeight: 24, paddingTop: 8 },
  durata: { color: o.inchiostro, fontFamily: o.medio, fontSize: 25, lineHeight: 33, letterSpacing: -0.55, paddingTop: 14, fontVariant: ['tabular-nums'] },
  avvio: { paddingTop: 32, paddingBottom: 12, gap: 12 },
  spiegazione: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 },
  secondaria: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  sezione: { paddingTop: 30, gap: 14 },
  titoloSezione: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 20, lineHeight: 28, flexShrink: 1 },
  intestazioneEspandibile: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  segno: { color: o.attenuato, fontFamily: o.font, fontSize: 22, width: 24, textAlign: 'center' },
  contenutoSezione: { gap: 14 },
  corpo: { color: o.inchiostro, fontFamily: o.font, fontSize: 16, lineHeight: 26 },
  mantra: { color: o.inchiostro, fontFamily: o.medio, fontSize: 25, lineHeight: 33, letterSpacing: -0.55 },
  passo: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', paddingVertical: 6 },
  numero: { color: o.attenuato, fontFamily: o.medio, fontSize: 15, lineHeight: 26, minWidth: 24, fontVariant: ['tabular-nums'] },
  nomePasso: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 17, lineHeight: 26, flexShrink: 1 },
  testoPasso: { flex: 1, gap: 8 },
  fonte: { paddingTop: 40, gap: 4 }
});
