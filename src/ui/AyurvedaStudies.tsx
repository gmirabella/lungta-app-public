import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONTI_STUDIES, guidaAyurveda, MOMENTI_AYURVEDA, momentoAyurveda, NOMI_DOSHA, type MomentoAyurveda } from '@/lib/ayurvedaStudies';
import { ultimiSquilibri } from '@/lib/checkIn';
import { etichetteApprovate, type Etichetta } from '@/lib/consiglio';
import { VOCI_KB } from '@/lib/consiglioDelGiorno';
import { chiaveGiorno } from '@/lib/data';
import { leggiImpostazioni, salvaImpostazioni, type CostituzioneAyurveda, type Dosha } from '@/lib/impostazioni';
import { leggiOsservazioneSintonia, type ScelteSintonia } from '@/lib/sintonia';
import { Bottone } from './Bottone';
import { Corpo } from './Testi';
import { font, useTema } from './tema';

const DOSHA: readonly Dosha[] = ['vata', 'pitta', 'kapha'];
const nomi = NOMI_DOSHA;
const OPZIONI = etichetteApprovate(VOCI_KB);

function Sezione({ titolo, children }: { titolo: string; children: ReactNode }) {
  const tema = useTema();
  return <View style={[styles.sezione, { borderTopColor: tema.linea }]}>
    <Text accessibilityRole="header" style={[styles.titolo, { color: tema.inchiostro }]}>{titolo}</Text>
    {children}
  </View>;
}

export function AyurvedaStudies({ versione, onLink }: { versione: number; onLink: (url: string) => void }) {
  const tema = useTema();
  const adesso = new Date();
  const giorno = chiaveGiorno(adesso);
  const [sintonia, setSintonia] = useState<{ giorno: string; scelte: ScelteSintonia | null }>();
  const [costituzione, setCostituzione] = useState<CostituzioneAyurveda>();
  const [squilibri, setSquilibri] = useState<Dosha[]>([]);
  const [profiloAperto, setProfiloAperto] = useState(false);
  const [fontiAperte, setFontiAperte] = useState(false);
  const [momentoScelto, setMomentoScelto] = useState<MomentoAyurveda>();
  const [esplora, setEsplora] = useState(false);
  const [scelteLibere, setScelteLibere] = useState<ScelteSintonia>({ stati: [], zone: [] });
  const [erroreProfilo, setErroreProfilo] = useState(false);
  const salvataggio = useRef(false);

  useEffect(() => {
    let attivo = true;
    void leggiImpostazioni().then(impostazioni => {
      if (attivo && !salvataggio.current) setCostituzione(impostazioni.costituzioneAyurveda);
    }).catch(() => {});
    void ultimiSquilibri().then(valori => {
      if (attivo) setSquilibri(valori.filter((valore): valore is Dosha => DOSHA.includes(valore as Dosha)));
    }).catch(() => {});
    void leggiOsservazioneSintonia(giorno).catch(() => null).then(scelte => {
      if (attivo) setSintonia({ giorno, scelte });
    });
    return () => { attivo = false; };
  }, [versione, giorno]);

  async function imposta(prossima?: CostituzioneAyurveda) {
    if (salvataggio.current) return;
    salvataggio.current = true;
    setErroreProfilo(false);
    try {
      const salvate = await salvaImpostazioni({ costituzioneAyurveda: prossima });
      setCostituzione(salvate.costituzioneAyurveda);
    } catch {
      setErroreProfilo(true);
    } finally {
      salvataggio.current = false;
    }
  }

  const pronta = sintonia?.giorno === giorno;
  const scelteOm = pronta ? sintonia.scelte : null;
  const scelte = esplora ? scelteLibere : scelteOm;
  const stati = scelte?.stati.map(s => s.nome).join(', ');
  const zone = scelte?.zone.map(z => z.nome).join(', ');
  const guida = guidaAyurveda(adesso, scelte, squilibri, costituzione);
  const momento = momentoScelto ?? momentoAyurveda(adesso);
  const gesti = guida.gesti.filter(gesto => gesto.momento === momento);
  const alterna = (tipo: keyof ScelteSintonia, e: Etichetta) => setScelteLibere(s => ({
    ...s,
    [tipo]: s[tipo].some(x => x.id === e.id) ? s[tipo].filter(x => x.id !== e.id) : [...s[tipo], e]
  }));

  return <View style={styles.pagina}>
    {guida.stagione && <View style={styles.intro}>
      <Text style={[styles.momento, { color: tema.accento }]}>In questa stagione</Text>
      <Text style={[styles.titolo, { color: tema.inchiostro }]}>{guida.stagione.nome} · {guida.stagione.periodo}</Text>
      <Corpo>{guida.letturaStagione}</Corpo>
      {guida.stagione.fonte.url && <Pressable accessibilityRole="link" style={styles.tasto}
        onPress={() => onLink(guida.stagione!.fonte.url!)}>
        <Corpo attenuato>Calendario stagionale di Kerstin Rosenberg ↗</Corpo>
      </Pressable>}
    </View>}
    <Sezione titolo="Scegli cosa consultare">
      <Corpo attenuato>Momento della giornata</Corpo>
      <View style={styles.rigaPulsanti}>
        {MOMENTI_AYURVEDA.map(voce => <Bottone key={voce} testo={voce}
          attivo={momento === voce} onPress={() => setMomentoScelto(voce)} />)}
      </View>
      <View style={styles.rigaPulsanti}>
        <Bottone testo="Da OM" attivo={!esplora} onPress={() => setEsplora(false)} />
        <Bottone testo="Esplora" attivo={esplora} onPress={() => setEsplora(true)} />
      </View>
      {!esplora && !pronta && <Corpo attenuato>Leggo la sintonia di oggi…</Corpo>}
      {!esplora && pronta && !scelteOm && <Corpo attenuato>Puoi consultare tutte le opzioni da Esplora, oppure usare la sintonia che confermi in Oggi.</Corpo>}
      {!esplora && scelteOm && <View style={styles.gruppo}>
        <Corpo>Come ti senti · {stati || 'Nessuna sensazione scelta'}</Corpo>
        <Corpo>Dove lo senti · {zone || 'Nessuna zona scelta'}</Corpo>
      </View>}
      {esplora && <>
        <Corpo>Come ti senti</Corpo>
        <View style={styles.rigaPulsanti}>
          {OPZIONI.stati.map(voce => <Bottone key={voce.id} testo={voce.nome}
            attivo={scelteLibere.stati.some(s => s.id === voce.id)} onPress={() => alterna('stati', voce)} />)}
        </View>
        <Corpo>Dove lo senti</Corpo>
        <View style={styles.rigaPulsanti}>
          {OPZIONI.zone.map(voce => <Bottone key={voce.id} testo={voce.nome}
            attivo={scelteLibere.zone.some(z => z.id === voce.id)} onPress={() => alterna('zone', voce)} />)}
        </View>
      </>}
    </Sezione>
    <Sezione titolo={`Da provare · ${momento.toLowerCase()}`}>
      {gesti.map(gesto => <View key={gesto.titolo} style={[styles.gesto, { borderLeftColor: tema.linea }]}>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>{gesto.titolo}</Text>
        <Corpo>{gesto.testo}</Corpo>
        <Text style={[styles.momento, { color: tema.attenuato }]}>{gesto.fonte}</Text>
      </View>)}
    </Sezione>
    <Sezione titolo="Ayurveda">
      {squilibri.length > 0 && <Corpo attenuato>Ultimo assestamento · {squilibri.map(d => nomi[d]).join(', ')}</Corpo>}
      <Corpo>{guida.ayurveda}</Corpo>
      <Pressable accessibilityRole="button" accessibilityLabel="Costituzione ayurvedica"
        accessibilityState={{ expanded: profiloAperto }} style={styles.apriProfilo}
        onPress={() => setProfiloAperto(aperto => !aperto)}>
        <Corpo attenuato>{costituzione
          ? `Costituzione · ${nomi[costituzione.prevalente]}${costituzione.secondario ? ` e ${nomi[costituzione.secondario]}` : ''}  ›`
          : 'Imposta la costituzione  ›'}</Corpo>
      </Pressable>
      {profiloAperto && <>
        <Corpo>Dosha prevalente</Corpo>
        <View style={styles.rigaPulsanti}>
          {DOSHA.map(d => <Bottone key={d} testo={nomi[d]} etichetta={`${nomi[d]} prevalente`}
            attivo={costituzione?.prevalente === d} onPress={() => void imposta({
              prevalente: d,
              secondario: costituzione?.secondario === d ? undefined : costituzione?.secondario
            })} />)}
        </View>
        {costituzione && <>
          <Corpo>Dosha secondario</Corpo>
          <View style={styles.rigaPulsanti}>
            {DOSHA.filter(d => d !== costituzione.prevalente).map(d => <Bottone key={d}
              testo={nomi[d]} etichetta={`${nomi[d]} secondario`} attivo={costituzione.secondario === d}
              onPress={() => void imposta({ prevalente: costituzione.prevalente, secondario: d })} />)}
            <Bottone testo="Nessuno" attivo={!costituzione.secondario}
              onPress={() => void imposta({ prevalente: costituzione.prevalente })} />
          </View>
          <Bottone testo="Azzera la costituzione" onPress={() => void imposta()} />
        </>}
        {erroreProfilo && <Corpo attenuato>Non ho potuto salvare la scelta. Riprova.</Corpo>}
      </>}

    </Sezione>
    <Sezione titolo="Bioenergetica">
      <Corpo attenuato>Osserva quando compare la sensazione, dove la riconosci e come cambia mentre ti muovi o ti riposi.</Corpo>
      {guida.domande.map(voce => <View key={voce.id} style={styles.gruppo}>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>{voce.nome}</Text>
        <Corpo>{voce.testo}</Corpo>
      </View>)}
      {guida.osservazioni.map(voce => <View key={voce.id} style={styles.gruppo}>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>{voce.nome}</Text>
        <Corpo>{voce.testo}</Corpo>
      </View>)}
      {!guida.domande.length && !guida.osservazioni.length &&
        <Corpo>Per iniziare, chiediti che cosa stavi facendo quando hai notato per la prima volta una sensazione oggi.</Corpo>}
    </Sezione>
    <Sezione titolo="Dal corso">
      <Pressable accessibilityRole="button" accessibilityLabel="Dispense e fonti" style={styles.tasto}
        accessibilityState={{ expanded: fontiAperte }} onPress={() => setFontiAperte(aperte => !aperte)}>
        <Corpo attenuato>Dispense e fonti {fontiAperte ? '−' : '+'}</Corpo>
      </Pressable>
      {fontiAperte && <>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>I ritmi quotidiani</Text>
        <Corpo>La dinacaryā organizza il risveglio, l’igiene e la pratica del mattino. La routine serale prepara il passaggio al riposo con luce più bassa, meno stimoli e gesti di cura. Nel corso l’abhyanga è un automassaggio con olio che si può adattare anche a una sola parte del corpo.</Corpo>
        <Corpo attenuato>Medicina ayurvedica · Lezioni 17, pp. 12 e 15–17, e 18, pp. 2–3 e 7–8.</Corpo>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>Il momento in cui emerge una sensazione</Text>
        <Corpo>Il corso invita a prestare attenzione a ciò che accade attorno a una sensazione. Per ripassare, distingui tre osservazioni: dove la noti, cosa stavi facendo e quale significato le stai dando.</Corpo>
        <Corpo attenuato>Bioenergetica · Lezione 6, p. 5, e lezione 12, pp. 3–4.</Corpo>
        <Text style={[styles.voce, { color: tema.inchiostro }]}>Respiro e immagini del corso</Text>
        <Corpo>La lezione sul respiro usa il prendere e il lasciare andare come immagini di esplorazione. Quella sullo stomaco usa la digestione come metafora di come accogliamo un’esperienza. Puoi partire da queste immagini per scrivere una domanda su di te.</Corpo>
        <Corpo attenuato>Bioenergetica · Lezione 7, pp. 7–8, e lezione 9, p. 3.</Corpo>
        {FONTI_STUDIES.map(fonte => <Pressable key={fonte.url} accessibilityRole="link" style={styles.tasto}
          onPress={() => onLink(fonte.url)}><Corpo attenuato>{fonte.nome} ↗</Corpo></Pressable>)}
      </>}
    </Sezione>
  </View>;
}

const styles = StyleSheet.create({
  pagina: { gap: 22 },
  intro: { gap: 8 },
  sezione: { gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 18 },
  gruppo: { gap: 4 },
  gesto: { gap: 4, borderLeftWidth: 2, paddingLeft: 14, marginBottom: 6 },
  momento: { fontFamily: font.sansMedio, fontSize: 13, lineHeight: 19 },
  titolo: { fontFamily: font.sansMedio, fontSize: 23, lineHeight: 30 },
  voce: { fontFamily: font.sansMedio, fontSize: 17, lineHeight: 23 },
  tasto: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  apriProfilo: { minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  rigaPulsanti: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }
});
