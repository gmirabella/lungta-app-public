import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { cercaSchede, famiglie, presetDaScheda, Scheda, schedaPerId, schedeDellaFamiglia } from '@/lib/archivio';
import { creaPraticaPersonale, DatiPraticaPersonale, elencaPratichePersonali, NOMI_TIPO, TipoPratica } from '@/lib/pratichePersonali';
import { creaPreset, DatiPreset, elencaPreset } from '@/lib/preset';
import { presetGiaSalvato } from '@/lib/scheda';
import { AyurvedaStudies } from '@/ui/AyurvedaStudies';
import { Bottone } from '@/ui/Bottone';
import { IconaFamiglia } from '@/ui/IconaFamiglia';
import { ModuloPratica } from '@/ui/ModuloPratica';
import { ModuloPreset } from '@/ui/ModuloPreset';
import { PaginaScheda } from '@/ui/PaginaScheda';
import { MOVIMENTO } from '@/ui/movimento/costanti';
import { Livello, SchermoMovimento } from '@/ui/movimento/SchermoMovimento';
import { Corpo, Titolo } from '@/ui/Testi';
import { font, useTema } from '@/ui/tema';
import { useSchermoCompatto } from '@/ui/useSchermoCompatto';

// Due tocchi nello stesso millisecondo devono comunque dare segni diversi.
let avvii = 0;
export function Archivio() {
  const tema = useTema();
  const { compatto } = useSchermoCompatto();
  const campoRicerca = useRef<ComponentRef<typeof TextInput>>(null);
  const [ricercaAFuoco, setRicercaAFuoco] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const [larghezzaGriglia, setLarghezzaGriglia] = useState(0);
  const spazioGriglia = larghezzaGriglia || Math.max(100, width - 52);
  const colonne = Math.max(1, Math.min(4, Math.floor((spazioGriglia + 12) / (Math.max(100, 92 * fontScale) + 12))));
  const latoCella = (spazioGriglia - (colonne - 1) * 12) / colonne;
  const router = useRouter();
  const [erroreLink, setErroreLink] = useState(false);
  const [famiglia, setFamiglia] = useState<string | null>(null);
  const [ricerca, setRicerca] = useState('');
  const daRicerca = useRef(false);
  const [scheda, setScheda] = useState<Scheda | null>(null);
  const [riferimentiAperti, setRiferimentiAperti] = useState(false);
  const [proprie, setProprie] = useState<Scheda[]>([]);
  const risultati = cercaSchede(ricerca, proprie);
  const [versione, setVersione] = useState(0);
  const [nuovaPratica, setNuovaPratica] = useState(false);
  const [moduloPreset, setModuloPreset] = useState(false);
  const [errorePreset, setErrorePreset] = useState(false);
  const [erroreAvvio, setErroreAvvio] = useState(false);
  useFocusEffect(useCallback(() => {
    if (compatto && !famiglia && !nuovaPratica) campoRicerca.current?.focus();
  }, [compatto, famiglia, nuovaPratica]));
  // Un link del consiglio (/archivio?scheda=<id>) apre direttamente la scheda, se è visibile.
  const { scheda: idScheda } = useLocalSearchParams<{ scheda?: string }>();
  const linkAperto = useRef<string | null>(null);
  useEffect(() => {
    let attivo = true;
    // Se la lettura non riesce resta l'elenco già mostrato.
    elencaPratichePersonali().then(p => {
      if (attivo) setProprie(p);
    }).catch(() => {});
    return () => {
      attivo = false;
    };
  }, [versione]);
  // Al ritorno sulla tab si rilegge: dopo un ripristino l'elenco cambia.
  useFocusEffect(useCallback(() => {
    setVersione(v => v + 1);
  }, []));
  useEffect(() => {
    if (!idScheda) {
      linkAperto.current = null;
      return;
    }
    if (linkAperto.current === idScheda) return;
    const trovata = schedaPerId(idScheda) ?? schedaPerId(idScheda, proprie);
    if (!trovata) return;
    linkAperto.current = idScheda;
    daRicerca.current = false;
    setFamiglia(trovata.famiglia);
    apriScheda(trovata.scheda);
    // Tolto il parametro, lo stesso link toccato di nuovo da Oggi riapre la scheda.
    router.setParams?.({ scheda: undefined });
  }, [idScheda, proprie]);
  async function salvaPratica(dati: DatiPraticaPersonale) {
    await creaPraticaPersonale(dati);
    setNuovaPratica(false);
    setVersione(v => v + 1);
  }
  async function salvaPreset(dati: DatiPreset) {
    try {
      const id = await creaPreset(dati);
      setErrorePreset(false);
      setModuloPreset(false);
      router.push({ pathname: '/pratica', params: { preset: id } });
    } catch {
      setErrorePreset(true);
    }
  }
  // Il timer parte con la durata della scheda; un preset uguale già salvato si riusa.
  async function avviaTimer(v: Scheda) {
    try {
      const dati = presetDaScheda(v);
      const id = presetGiaSalvato(dati, await elencaPreset())?.id ?? await creaPreset(dati);
      setErroreAvvio(false);
      // avvio cambia a ogni tocco: Pratica, che resta montata, si reimposta anche con lo stesso preset.
      router.push({ pathname: '/pratica', params: { preset: id, avvio: `${Date.now()}-${++avvii}` } });
    } catch {
      setErroreAvvio(true);
    }
  }
  const apriScheda = (v: Scheda) => {
    setErroreLink(false);
    setModuloPreset(false);
    setErrorePreset(false);
    setErroreAvvio(false);
    setScheda(v);
  };
  const proposta = scheda && moduloPreset ? presetDaScheda(scheda) : null;
  const riferimenti = famiglia ? schedeDellaFamiglia(famiglia) : [];
  const schedePersonali = famiglia ? schedeDellaFamiglia(famiglia, proprie) : [];
  const schede = [...riferimenti, ...schedePersonali];
  const nota = (v: Scheda) => v.tradizione === 'personale' ? `Pratica propria · ${NOMI_TIPO[v.tipo as TipoPratica] ?? ''}` : undefined;
  const indietro = useCallback(() => {
    setErroreLink(false);
    if (scheda) {
      setScheda(null);
      if (daRicerca.current) { setFamiglia(null); daRicerca.current = false; }
      return true;
    }
    if (famiglia) {
      setRiferimentiAperti(false);
      setFamiglia(null);
      return true;
    }
    if (ricerca) { setRicerca(''); return true; }
    return false;
  }, [scheda, famiglia, ricerca]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', indietro);
    return () => sub.remove();
  }, [indietro]));
  const nomeFamiglia = famiglie.find(f => f[0] === famiglia)?.[1];
  const riga = (nome: string, onPress: () => void, icon?: string, nota?: string, chiave = nome) => <Pressable key={chiave} accessibilityRole="button" accessibilityLabel={nome} onPress={onPress} style={({
    pressed
  }) => [styles.riga, {
    borderBottomColor: tema.linea,
    opacity: pressed ? .55 : 1
  }]}>{icon ? <IconaFamiglia id={`famiglia-${icon}`} size={64} /> : null}<View style={{
      flex: 1,
      gap: 4
    }}><Text style={{
        fontFamily: icon ? font.serif : font.sansMedio,
        fontSize: icon ? 21 : 18,
        color: tema.inchiostro
      }}>{nome}</Text>{nota ? <Text style={{
        fontFamily: font.sans,
        fontSize: 13,
        color: tema.attenuato
      }}>{nota}</Text> : null}</View><Text style={{
      color: tema.attenuato,
      fontSize: 22
    }}>›</Text></Pressable>;
  const studiesAperti = famiglia === 'ayurveda';
  const apriLink = (url: string) => {
    setErroreLink(false);
    void Linking.openURL(url).catch(() => setErroreLink(true));
  };
  const apriRisultato = (risultato: typeof risultati[number]) => {
    daRicerca.current = true;
    setFamiglia(risultato.famiglia);
    apriScheda(risultato.scheda);
  };
  return <SchermoMovimento key={studiesAperti ? (scheda?.id ?? 'ayurveda-studies') : 'archivio'}>
    {famiglia && !scheda && famiglia !== 'altro' ? <Livello fattore={MOVIMENTO.parallasse.luna} cresce style={{ alignItems: 'center', paddingVertical: 8 }}><IconaFamiglia id={`famiglia-${famiglia}`} size={compatto ? 88 : MOVIMENTO.archivio.icona} /></Livello> : null}
    {famiglia ? <Pressable accessibilityRole="button" accessibilityLabel="Indietro" onPress={indietro} style={{
      paddingVertical: 12,
      alignSelf: 'flex-start'
    }}><Corpo attenuato>‹ {scheda ? nomeFamiglia : 'Archivio'}</Corpo></Pressable> : null}
    {scheda ? null : <><Titolo>{nomeFamiglia ?? 'Archivio'}</Titolo><View style={{
      height: 16
    }} /></>}
    {!famiglia ? <>
      <View style={[styles.ricerca, { borderColor: ricercaAFuoco ? tema.inchiostro : tema.linea }]}>
        <TextInput ref={campoRicerca} accessibilityLabel="Cerca nell’Archivio" placeholder="Cerca una pratica o un argomento"
          placeholderTextColor={tema.attenuato} value={ricerca} onChangeText={setRicerca}
          style={[styles.campoRicerca, { color: tema.inchiostro }]} returnKeyType="search"
          autoCorrect={false} autoCapitalize="none" disableFullscreenUI submitBehavior="submit"
          underlineColorAndroid="transparent" onFocus={() => setRicercaAFuoco(true)} onBlur={() => setRicercaAFuoco(false)}
          onSubmitEditing={() => { if (risultati[0]) apriRisultato(risultati[0]); }} />
        {ricerca ? <Pressable accessibilityRole="button" accessibilityLabel="Cancella ricerca"
          style={styles.cancella} onPress={() => setRicerca('')}><Corpo>×</Corpo></Pressable> : null}
      </View>
      {compatto && !ricerca.trim() ? <Text style={{ color: tema.attenuato, fontFamily: font.sans, fontSize: 13, marginBottom: 8 }}>Scrivi per cercare · Invio apre il primo risultato · Tab sposta il focus</Text> : null}
      {ricerca.trim() ? <View>
        <Corpo attenuato>{risultati.length ? `${risultati.length} risultati · Invio apre il primo` : 'Nessuna scheda trovata. Prova con un altro nome o argomento.'}</Corpo>
        {risultati.map(r => riga(r.scheda.nome, () => apriRisultato(r), undefined, famiglie.find(f => f[0] === r.famiglia)?.[1], r.scheda.id))}
      </View> : <><View testID="griglia-famiglie" style={styles.griglia}
      onLayout={evento => setLarghezzaGriglia(evento.nativeEvent.layout.width)}>
      {famiglie.map(([id, nome]) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={nome}
        onPress={() => setFamiglia(id)} style={({ pressed }) => [styles.cella, compatto && { minHeight: 120, gap: 6 }, { width: latoCella, opacity: pressed ? 0.6 : 1 }]}>
        <View style={[styles.iconaCella, compatto && { width: 72, height: 72 }]}><IconaFamiglia id={`famiglia-${id}`} size={compatto ? 64 : 76} grana={false} /></View>
        <Text style={[styles.nomeCella, { color: tema.inchiostro }]}>{nome}</Text>
      </Pressable>)}
    </View><View style={{
        height: 20
      }} /><Bottone testo="Nuova pratica" attivo={nuovaPratica} onPress={() => setNuovaPratica(n => !n)} />{nuovaPratica ? <ModuloPratica onSalva={salvaPratica} /> : null}</>}
    </> : null}
    {famiglia === 'timer' && !scheda ? <View style={{
      gap: 20,
      paddingVertical: 20
    }}><Corpo attenuato>Scegli quanto tempo dedicarti.</Corpo><Bottone testo="Apri il timer libero" onPress={() => router.push('/pratica')} /></View> : null}
    {studiesAperti && !scheda ? <>
      <AyurvedaStudies versione={versione} onLink={apriLink} />
      {schedePersonali.map(v => riga(v.nome, () => apriScheda(v), undefined, nota(v), v.id))}
      {riferimenti.length > 0 ? <View style={{ marginTop: 16 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Approfondimenti ayurvedici" accessibilityState={{ expanded: riferimentiAperti }}
          onPress={() => setRiferimentiAperti(aperti => !aperti)} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Corpo attenuato>Approfondimenti ayurvedici {riferimentiAperti ? '−' : '+'}</Corpo>
        </Pressable>
        {riferimentiAperti ? riferimenti.map(v => riga(v.nome, () => apriScheda(v), undefined, undefined, v.id)) : null}
      </View> : null}
    </> : null}
    {famiglia && !scheda && !studiesAperti ? <>{schede.map(v => riga(v.nome, () => apriScheda(v), undefined, nota(v), v.id))}{schede.length === 0 && famiglia !== 'timer' ? <Corpo attenuato>Non ci sono ancora schede in questa famiglia.</Corpo> : null}</> : null}
    {erroreLink ? <Corpo attenuato>Non è stato possibile aprire il link. Riprova tra poco.</Corpo> : null}
    {scheda ? <PaginaScheda scheda={scheda} onAvvia={() => avviaTimer(scheda)} onPreset={() => setModuloPreset(m => !m)} onLink={apriLink} sotto={<>{erroreAvvio ? <Corpo attenuato>Non è stato possibile aprire il timer.</Corpo> : null}{proposta ? <ModuloPreset iniziale={{ id: '', ...proposta }} durataSec={proposta.durataSec ?? 900} onSalva={salvaPreset} /> : null}{errorePreset ? <Corpo attenuato>Non è stato possibile salvare il preset.</Corpo> : null}</>} /> : null}
  </SchermoMovimento>;
}
const styles = StyleSheet.create({
  ricerca: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, marginBottom: 16 },
  campoRicerca: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 12, fontFamily: font.sans, fontSize: 16 },
  cancella: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  griglia: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 20, paddingTop: 12, paddingBottom: 8 },
  cella: { alignItems: 'center', minHeight: 148, paddingVertical: 8, gap: 10 },
  iconaCella: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  nomeCella: { fontFamily: font.sansMedio, fontSize: 14, lineHeight: 20, textAlign: 'center', alignSelf: 'stretch' },
  riga: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingVertical: 18,
    borderBottomWidth: 1,
    minHeight: 64
  }
});
