import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { calcolaTithi } from '@/lib/astronomia';
import { giornoLunareDelMattino } from '@/lib/calendario';
import { momentoDelCiclo } from '@/lib/ciclo';
import { Etichetta, etichetteApprovate, segmentiConsiglio } from '@/lib/consiglio';
import { VOCI_KB } from '@/lib/consiglioDelGiorno';
import { letturaDiOggi, LetturaGiorno } from '@/lib/letturaGiorno';
import { confermaSintonia, leggiOsservazioneSintonia, riapriSintonia, stessaSintonia, ScelteSintonia, SintoniaVisibile } from '@/lib/sintonia';
import { chiaveGiorno, dataEstesa } from '@/lib/data';
import { finestraSeminaDi } from '@/lib/semina';
import { finestraSguardoDi } from '@/lib/sguardo';
import { domandeApprovate, finestraSquilibriDi } from '@/lib/squilibri';
import type { AmbitoSintonia } from '@/lib/workerSintonia';
import { Allenamenti } from '@/ui/Allenamenti';
import { FrequencySetter } from '@/ui/FrequencySetter';
import { LetturaOggi } from '@/ui/LetturaOggi';
import { RipresaRapida } from '@/ui/RipresaRapida';
import { SchedaSemina } from '@/ui/SchedaSemina';
import { TestoEspandibile } from '@/ui/TestoEspandibile';
import { SchedaSguardo } from '@/ui/SchedaSguardo';
import { SchedaSquilibri } from '@/ui/SchedaSquilibri';
import { Scena } from '@/ui/Scena';
import { AccessoImpostazioni, SchermoOrganico } from '@/ui/organica/SchermoOrganico';
import { organica as o } from '@/ui/organica/tokens';
import { Saluto } from '@/ui/Saluto';
import { useSchermoCompatto } from '@/ui/useSchermoCompatto';

export function Oggi({ adesso }: { adesso: Date }) {
  const { compatto, testataAffiancata } = useSchermoCompatto();
  // Il giorno lunare si legge al mattino, come nel calendario; la luna disegnata segue la fase reale di adesso.
  const giorno = useMemo(() => ({ ...giornoLunareDelMattino(adesso), elongazione: calcolaTithi(adesso).elongazione }), [adesso]);
  const chiave = chiaveGiorno(adesso);
  const [lettura, setLettura] = useState<LetturaGiorno | null>(null);
  const [scelte, setScelte] = useState<ScelteSintonia>({ stati: [], zone: [] });
  const [salvata, setSalvata] = useState<SintoniaVisibile | null>(null);
  const [caricata, setCaricata] = useState(false);
  const [pendente, setPendente] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [ambito, setAmbito] = useState<AmbitoSintonia>('corpo');
  const richiestaInCorso = useRef(false);
  const bozzaModificata = useRef(false);
  const giornoCaricato = useRef(chiave);
  const osservazioneLetta = useRef<{ giorno: string; revisione?: string } | null>(null);
  const etichette = useMemo(() => etichetteApprovate(VOCI_KB), []);
  const semina = useMemo(() => finestraSeminaDi(adesso), [adesso]);
  const finestraSguardo = useMemo(() => finestraSguardoDi(adesso), [adesso]);
  // La scheda del giorno 8 compare solo se la knowledge base ha domande approvate.
  const squilibri = useMemo(() => finestraSquilibriDi(adesso), [adesso]);
  const domandeSquilibri = useMemo(() => domandeApprovate(VOCI_KB), []);
  // Solo l'ultima richiesta aggiorna il testo: una risposta lenta non copre quella di un tocco successivo.
  const ultima = useRef(0);
  const [qualitaCiclo, setQualitaCiclo] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    let attivo = true;
    momentoDelCiclo(adesso).then(q => attivo && setQualitaCiclo(q));
    return () => {
      attivo = false;
    };
  }, [adesso]);

  const adessoAttuale = useRef(adesso);
  adessoAttuale.current = adesso;
  useEffect(() => {
    let attivo = true;
    setLettura(null);
    letturaDiOggi(adessoAttuale.current).then(r => attivo && setLettura(r)).catch(() => {
      if (attivo) setLettura({ testo: `La Luna è ${giorno.fase}. Un momento per ascoltare come inizia questa giornata.`, fonti: [], locale: true });
    });
    return () => { attivo = false; };
  }, [adesso, chiave]);

  // Il ritorno dalle Impostazioni rilegge il contesto e i filtri, senza generare consigli.
  useEffect(() => {
    let attivo = true;
    const nuovoGiorno = giornoCaricato.current !== chiave;
    if (nuovoGiorno) {
      giornoCaricato.current = chiave;
      bozzaModificata.current = false;
      ultima.current += 1;
      richiestaInCorso.current = false;
      setPendente(false);
      setSalvata(null);
      setScelte({ stati: [], zone: [] });
      setCaricata(false);
      setErrore(null);
      osservazioneLetta.current = null;
    }
    const revisione = ultima.current;
    Promise.all([riapriSintonia(adesso), leggiOsservazioneSintonia(chiave)]).then(([r, osservazione]) => {
      if (!attivo || revisione !== ultima.current) return;
      const aggiornata = osservazione?.revisione && osservazioneLetta.current?.giorno === chiave
        && osservazione.revisione !== osservazioneLetta.current.revisione;
      osservazioneLetta.current = { giorno: chiave, revisione: osservazione?.revisione };
      if (aggiornata) bozzaModificata.current = false;
      setSalvata(r);
      if (!bozzaModificata.current) setScelte(osservazione ?? r?.selezioni ?? { stati: [], zone: [] });
    }).catch(() => {
      if (attivo && revisione === ultima.current) setErrore('Non riesco a leggere la sintonia salvata. Puoi riprovare confermando le tue scelte.');
    }).finally(() => { if (attivo) setCaricata(true); });
    return () => { attivo = false; };
  }, [adesso, chiave]);

  const alterna = (tipo: 'stati' | 'zone', e: Etichetta) => {
    bozzaModificata.current = true;
    setScelte(s => ({ ...s, [tipo]: s[tipo].some(x => x.id === e.id) ? s[tipo].filter(x => x.id !== e.id) : [...s[tipo], e] }));
  };
  const conferma = async () => {
    if (richiestaInCorso.current || !caricata) return;
    richiestaInCorso.current = true;
    const n = ++ultima.current;
    setPendente(true);
    setErrore(null);
    try {
      const r = await confermaSintonia(adessoAttuale.current, scelte);
      if (n !== ultima.current) return;
      if (r.salvata) {
        // Una modifica del contesto durante la rete non riabilita una pratica esclusa.
        const visibile = await riapriSintonia(adessoAttuale.current);
        if (n === ultima.current) setSalvata(visibile);
      } else setErrore(r.errore === 'limite'
        ? 'Il limite di oggi è stato raggiunto. Il consiglio precedente resta disponibile.'
        : 'Le proposte non sono disponibili ora. Le scelte restano qui; puoi confermare di nuovo.');
    } catch {
      if (n === ultima.current) setErrore('Non riesco a salvare la sintonia. Le scelte restano qui; puoi riprovare.');
    } finally {
      if (n === ultima.current) { richiestaInCorso.current = false; setPendente(false); }
    }
  };
  const modificata = !!salvata && (salvata.obsoleta || !stessaSintonia(scelte, salvata.selezioni));
  const proposta = salvata?.risposta.proposte[ambito];
  const testoConsiglio = proposta ? segmentiConsiglio(proposta.testo, proposta.praticaIds, VOCI_KB).map((s, i) =>
    s.praticaId ? <Text key={i} accessibilityRole="link" onPress={() => router.push({ pathname: '/archivio', params: { scheda: s.praticaId } })} style={styles.pratica}>{s.testo}</Text> : s.testo
  ) : null;
  const pratica = proposta ? VOCI_KB.find(v => v.id === proposta.praticaIds[0]) : null;

  return (
    <SchermoOrganico pagina="Oggi" azioneDestra={<AccessoImpostazioni onPress={() => router.push('/impostazioni')} />}>
      <View style={[styles.lunare, compatto && { minHeight: 0, paddingVertical: 16 }, testataAffiancata && { flexDirection: 'row', justifyContent: 'center', gap: 18 }]}>
        <View style={compatto ? undefined : styles.luna}><Scena elongazione={giorno.elongazione} lato={compatto ? 96 : 142} /></View>
        <View accessible accessibilityLabel={`${giorno.giornoLunare}° giorno lunare, luna ${giorno.fase}`} style={[styles.giorno, compatto && { paddingTop: testataAffiancata ? 0 : 12, flexShrink: 1 }]}>
          <Text style={[styles.titolo, compatto && { fontSize: 28, lineHeight: 32 }]}><Text>{String(giorno.giornoLunare)}</Text>{'° giorno\nlunare'}</Text>
          <Text style={styles.fase}>{`luna ${giorno.fase}`}</Text>
        </View>
      </View>
      <View style={styles.lettura}>
        <Text accessibilityRole="header" style={styles.titoloSezione}>Oggi</Text>
        {lettura ? <LetturaOggi key={`${chiave}:${lettura.testo}:${lettura.sintesi ?? ''}`} lettura={lettura} />
          : <Text style={styles.testoLettura}>La lettura della giornata…</Text>}
      </View>
      <FrequencySetter stati={etichette.stati} zone={etichette.zone} scelte={scelte} onAlterna={alterna} onConferma={conferma}
        pendente={pendente || !caricata} modificata={modificata} confermata={!!salvata} />
      <View style={styles.consiglio}>
        <Text accessibilityRole="header" style={styles.titoloSezione}>Consiglio per te</Text>
        <View accessibilityRole="tablist" style={styles.ambiti}>{([
          ['corpo', 'Corpo'], ['mente', 'Mente'], ['spirituale', 'Pratica spirituale']
        ] as const).map(([id, nome]) => <Pressable key={id} accessibilityRole="tab" accessibilityLabel={nome} accessibilityState={{ selected: ambito === id }} onPress={() => setAmbito(id)} style={[styles.ambito, ambito === id && styles.ambitoAttivo]}>
          <Text style={[styles.nomeAmbito, ambito === id && styles.nomeAmbitoAttivo]}>{nome}</Text>
        </Pressable>)}</View>
        {modificata && <Text style={styles.nota}>Riferito alla sintonia precedente</Text>}
        {errore && <Text accessibilityRole="alert" style={styles.errore}>{errore}</Text>}
        {!caricata ? <Text style={styles.nota}>Ritrovo la tua sintonia…</Text> : !salvata ? <Text style={styles.testoConsiglio}>Le proposte arrivano dopo la conferma della sintonia. Le selezioni sono facoltative.</Text> : proposta ? <>
          <TestoEspandibile key={proposta.testo} testo={proposta.testo} style={styles.testoConsiglio}>{testoConsiglio}</TestoEspandibile>
          {pratica && <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/archivio', params: { scheda: pratica.id } })} style={styles.apriPratica}><Text style={styles.apriTesto}>{pratica.nome}</Text><Text style={styles.nota}>Apri la pratica</Text></Pressable>}
        </> : <Text style={styles.testoConsiglio}>Per questo ambito non ci sono proposte disponibili. Puoi scegliere un altro ambito o modificare la sintonia.</Text>}
      </View>
      {semina ? <SchedaSemina apertura={semina.apertura} /> : null}
      {finestraSguardo ? <SchedaSguardo adesso={adesso} /> : null}
      {squilibri && domandeSquilibri.length > 0 ? <SchedaSquilibri apertura={squilibri.apertura} domande={domandeSquilibri} /> : null}
      <RipresaRapida organica />
      <View style={styles.dettagli}>
        <View style={styles.testata}>
          <Text style={styles.data}>{dataEstesa(adesso)}</Text>

        </View>
        <Saluto adesso={adesso} giornoLunare={giorno.giornoLunare} />
        {qualitaCiclo ? <View testID="qualita-ciclo"><Text style={styles.qualita}>{qualitaCiclo}</Text></View> : null}
        <Allenamenti giorno={chiave} />
      </View>
    </SchermoOrganico>
  );
}

const styles = StyleSheet.create({
  lunare: { minHeight: 302, alignItems: 'center' },
  luna: { position: 'absolute', top: 24, alignSelf: 'center' },
  giorno: { paddingTop: 184, alignItems: 'center' },
  titolo: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 36, lineHeight: 40, letterSpacing: -1.2, textAlign: 'center', includeFontPadding: false },
  fase: { color: o.attenuato, fontFamily: o.font, fontSize: 14, paddingTop: 9 },
  lettura: { paddingTop: 12, paddingBottom: 10 },
  titoloSezione: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 24, lineHeight: 32, marginBottom: 12, letterSpacing: -0.4 },
  testoLettura: { color: o.inchiostro, fontFamily: o.font, fontSize: 16, lineHeight: 25 },
  nota: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 },
  consiglio: { paddingTop: 28, paddingBottom: 30 },
  ambiti: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  ambito: { flex: 1, minHeight: 52, paddingBottom: 8, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  ambitoAttivo: { borderBottomColor: o.inchiostro },
  nomeAmbito: { color: o.attenuato, fontFamily: o.font, fontSize: 14, lineHeight: 20 },
  nomeAmbitoAttivo: { color: o.inchiostro, fontFamily: o.titolo },
  apriPratica: { minHeight: 48, paddingVertical: 12, gap: 4, marginTop: 12 },
  apriTesto: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 16, lineHeight: 24 },
  errore: { color: o.inchiostro, fontFamily: o.medio, fontSize: 14, lineHeight: 22, marginBottom: 12 },
  etichettaConsiglio: { color: o.attenuato, fontFamily: o.font, fontSize: 13, paddingBottom: 10 },
  // Token advice di DESIGN.md (16/24, -0.2), ridotto su richiesta dell'utente.
  testoConsiglio: { color: o.inchiostro, fontFamily: o.medio, fontSize: 16, lineHeight: 24, letterSpacing: -0.2, flexShrink: 1 },
  dettagli: { marginTop: 32 },
  testata: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 },
  data: { color: o.attenuato, fontFamily: o.font, fontSize: 13, flexShrink: 1 },
  link: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  qualita: { color: o.attenuato, fontFamily: o.font, fontSize: 15, lineHeight: 24, textAlign: 'center' },
  // Il nome di una pratica nel consiglio è un link: in bold, come le azioni di DESIGN.md.
  pratica: { fontFamily: o.titolo }
});
