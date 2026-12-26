import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { aggiungiAllenamento, ALLENAMENTI, allenamentiTra, TipoAllenamento } from '@/lib/allenamenti';
import { chiaveGiorno, dataEstesa, intervalloGiorni, nomeMese } from '@/lib/data';
import {
  AllenamentoPercorso,
  GiornoTracker,
  mese,
  nomeTipo,
  Periodo,
  riepilogo,
  Riepilogo,
  SessionePercorso,
  settimana,
  settimanaTracker,
  storicoGiorno,
  Tracker
} from '@/lib/percorso';
import { sessioniTra } from '@/lib/sessioni';
import { organica as o } from '@/ui/organica/tokens';
import { Schermo } from '@/ui/Schermo';
import { CalendarioUnificato } from '@/ui/CalendarioUnificato';
import { Corpo, Etichetta, Titolo } from '@/ui/Testi';
import { font, useTema } from '@/ui/tema';

const piuGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

type Calcolo<T> = (sessioni: SessionePercorso[], allenamenti: AllenamentoPercorso[]) => T;

function useDati<T>(periodo: Periodo, versione: number, calcola: Calcolo<T>): T | null {
  const [dati, setDati] = useState<T | null>(null);
  useEffect(() => {
    let attivo = true;
    Promise.all([sessioniTra(periodo.da, periodo.a), allenamentiTra(chiaveGiorno(periodo.da), chiaveGiorno(periodo.a))]).then(
      ([s, a]) => {
        if (attivo) setDati(calcola(s, a));
      }
    );
    return () => {
      attivo = false;
    };
  }, [periodo, versione, calcola]);
  return dati;
}

export function Percorso({ adesso }: { adesso: Date }) {
  const [sett, setSett] = useState(() => settimana(adesso));
  const [mes, setMes] = useState(() => mese(adesso));
  const [versione, setVersione] = useState(0);
  const oggi = chiaveGiorno(adesso);
  useEffect(() => {
    setSett(settimana(adesso));
    setMes(mese(adesso));
    // Solo al cambio di giorno: dopo mezzanotte si torna alla settimana corrente.
  }, [oggi]);
  const tracker = useDati(sett, versione, useCallback<Calcolo<Tracker>>((s, a) => settimanaTracker(sett.da, s, a, adesso), [sett, adesso]));
  const datiMese = useDati(mes, versione, useCallback<Calcolo<Riepilogo>>((s, a) => riepilogo(s, a, mes), [mes]));
  const [scelto, setScelto] = useState<{ data: string; dove: 'settimana' | 'mese' } | null>(null);
  useEffect(() => setScelto(null), [sett, mes]);
  const scegli = (dove: 'settimana' | 'mese') => (data: string) =>
    setScelto(s => (s?.data === data && s.dove === dove ? null : { data, dove }));

  return (
    <Schermo>
      <Etichetta>Percorso</Etichetta>
      <View style={styles.spazio} />

      <QuestaSettimana
        titolo={sett.a > adesso ? 'Questa settimana' : intervalloGiorni(sett.da, piuGiorni(sett.a, -1))}
        tracker={tracker}
        precedente={() => setSett(s => settimana(piuGiorni(s.da, -7)))}
        successiva={sett.a <= adesso ? () => setSett(s => settimana(piuGiorni(s.da, 7))) : undefined}
        scegli={scegli('settimana')}
      />
      {scelto?.dove === 'settimana' && <Storico data={scelto.data} versione={versione} />}
      <GiornoPassato periodo={sett} adesso={adesso} registrato={() => setVersione(v => v + 1)} />

      <Sezione
        titolo={nomeMese(mes.da)}
        nome="Mese"
        dati={datiMese}
        vuoto="Nessuna pratica in questo mese."
        precedente={() => setMes(m => mese(new Date(m.da.getFullYear(), m.da.getMonth() - 1, 1)))}
        successiva={() => setMes(m => mese(m.a))}
      />
      <CalendarioUnificato periodo={mes} adesso={adesso} />
      {scelto?.dove === 'mese' && <Storico data={scelto.data} versione={versione} />}
    </Schermo>
  );
}

const RIGHE_TRACKER: { nome: string; segnato: (g: GiornoTracker) => boolean; si: string; no: string; minuti?: true }[] = [
  { nome: 'Pratiche', segnato: g => g.pratica, si: 'Pratica', no: 'Nessuna pratica', minuti: true },
  { nome: 'Muay Thai', segnato: g => g.muayThai, si: 'Muay Thai', no: 'Niente Muay Thai' },
  { nome: 'Sparring', segnato: g => g.sparring, si: 'Sparring', no: 'Niente Sparring' },
  { nome: 'Yoga in studio', segnato: g => g.yogaStudio, si: 'Yoga in studio', no: 'Niente Yoga in studio' }
];

const giornoDa = (data: string) => new Date(`${data}T12:00:00`);

function Storico({ data, versione }: { data: string; versione: number }) {
  const [righe, setRighe] = useState<string[] | null>(null);
  useEffect(() => {
    let attivo = true;
    const da = giornoDa(data);
    const inizio = new Date(da.getFullYear(), da.getMonth(), da.getDate());
    const fine = piuGiorni(inizio, 1);
    Promise.all([sessioniTra(inizio, fine, true), allenamentiTra(data, chiaveGiorno(fine))]).then(([s, a]) => {
      if (attivo) setRighe(storicoGiorno(data, s, a));
    });
    return () => {
      attivo = false;
    };
  }, [data, versione]);
  return (
    <View style={styles.storico} testID="storico">
      <Text style={styles.storicoData}>{dataEstesa(giornoDa(data))}</Text>
      {righe?.length === 0 && <Text style={styles.storicoVuoto}>Nessuna pratica in questo giorno.</Text>}
      {righe?.map((r, i) => (
        <Text key={`${i}-${r}`} style={[styles.storicoRiga, /^(Prima|Dopo):/.test(r) && { color: o.attenuato, fontSize: 14 }]}>
          {r}
        </Text>
      ))}
    </View>
  );
}

function QuestaSettimana(props: {
  titolo: string;
  tracker: Tracker | null;
  precedente: () => void;
  successiva?: () => void;
  scegli: (data: string) => void;
}) {
  const { tracker } = props;
  const { fontScale } = useWindowDimensions();
  const larghezzaTracker = 104 + 7 * Math.max(44, Math.ceil(24 * fontScale));
  const perTipo = tracker
    ? Object.entries(tracker.minutiPerTipo).sort((x, y) => y[1] - x[1]).map(([tipo, min]) => `${nomeTipo(tipo)} ${min} min`)
    : [];
  const date = tracker?.giorni.map(g => dataEstesa(giornoDa(g.data))) ?? [];
  return (
    <View style={styles.sezione}>
      <View style={styles.testata}>
        <Freccia testo="‹" etichetta="Settimana precedente" onPress={props.precedente} />
        <Text style={styles.trackerTitolo}>{props.titolo}</Text>
        {props.successiva ? <Freccia testo="›" etichetta="Settimana successiva" onPress={props.successiva} /> : <View style={styles.freccia} />}
      </View>
      {tracker?.vuota && <Text style={styles.trackerVuota}>Nessuna pratica in questa settimana.</Text>}
      {tracker && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%', padding: 3 }}>
        <View style={[styles.tracker, { minWidth: larghezzaTracker, flex: 1 }]}>
          <View style={styles.trackerRiga}>
            <View style={styles.trackerNome} />
            {tracker.giorni.map((g, i) => (
              <Pressable
                key={g.data}
                style={styles.trackerCella}
                onPress={() => props.scegli(g.data)}
                accessibilityRole="button"
                accessibilityLabel={g.oggi ? `Oggi, ${date[i]}` : `Storico di ${date[i]}`}
              >
                <View style={[styles.puntoOggi, { opacity: g.oggi ? 1 : 0 }]} />
                <Text style={[styles.iniziale, g.oggi && styles.inizialeOggi]}>{g.iniziale}</Text>
              </Pressable>
            ))}
          </View>
          {RIGHE_TRACKER.map(riga => (
            <View key={riga.nome} style={styles.trackerRiga}>
              <View style={styles.trackerNome}>
                <Text style={styles.trackerEtichetta}>{riga.nome}</Text>
                {riga.minuti && <Text style={styles.trackerMinuti}>{`${tracker.minuti} minuti`}</Text>}
              </View>
              {tracker.giorni.map((g, i) => {
                const pieno = riga.segnato(g);
                return (
                  <Pressable
                    key={g.data}
                    style={styles.trackerCella}
                    onPress={() => props.scegli(g.data)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`${pieno ? riga.si : riga.no} ${date[i]}`}
                  >
                    <View style={[styles.segno, pieno && styles.segnoPieno]} />
                  </Pressable>
                );
              })}
            </View>
          ))}
          {perTipo.length > 0 && <Text style={styles.trackerPerTipo}>{perTipo.join(' · ')}</Text>}
        </View>
        </ScrollView>
      )}
    </View>
  );
}

function Sezione(props: {
  titolo: string;
  nome: string;
  dati: Riepilogo | null;
  vuoto: string;
  precedente: () => void;
  successiva?: () => void;
}) {
  const tema = useTema();
  const righe = props.dati ? Object.entries(props.dati.minutiPerTipo).sort((x, y) => y[1] - x[1]) : [];
  const massimo = Math.max(1, ...righe.map(([, min]) => min));

  return (
    <View style={styles.sezione}>
      <View style={styles.testata}>
        <Freccia testo="‹" etichetta={`${props.nome} precedente`} onPress={props.precedente} />
        <Titolo style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>{props.titolo}</Titolo>
        {props.successiva ? <Freccia testo="›" etichetta={`${props.nome} successivo`} onPress={props.successiva} /> : <View style={styles.freccia} />}
      </View>

      {props.dati && righe.length === 0 && <Corpo attenuato>{props.vuoto}</Corpo>}
      {righe.map(([tipo, minuti]) => (
        <View key={tipo} style={styles.riga}>
          <View style={styles.rigaTesto}>
            <Text style={[styles.nome, { color: tema.inchiostro }]}>{nomeTipo(tipo)}</Text>
            <Text style={[styles.valore, { color: tema.attenuato }]}>{`${minuti} min`}</Text>
          </View>
          <View style={[styles.binario, { backgroundColor: tema.linea }]}>
            <View style={[styles.barra, { backgroundColor: tema.barra, width: `${(minuti / massimo) * 100}%` }]} />
          </View>
        </View>
      ))}

      {props.dati && (
        <View style={styles.allenamenti}>
          {ALLENAMENTI.filter(a => props.dati!.allenamenti[a.tipo] > 0).map(a => (
            <Text key={a.tipo} style={[styles.allenamento, { color: tema.attenuato }]}>
              {`${a.nome} · ${props.dati!.allenamenti[a.tipo]}`}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Freccia({ testo, etichetta, onPress }: { testo: string; etichetta: string; onPress: () => void }) {
  const tema = useTema();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={etichetta} hitSlop={12} style={styles.freccia}>
      <Text style={[styles.frecciaTesto, { color: tema.attenuato }]}>{testo}</Text>
    </Pressable>
  );
}

function GiornoPassato({ periodo, adesso, registrato }: { periodo: Periodo; adesso: Date; registrato: () => void }) {
  const tema = useTema();
  const [scelto, setScelto] = useState<Date | null>(null);
  const giorni = Array.from({ length: 7 }, (_, i) => piuGiorni(periodo.da, i)).filter(g => g <= adesso);

  useEffect(() => setScelto(null), [periodo]);

  async function registra(tipo: TipoAllenamento) {
    if (!scelto) return;
    await aggiungiAllenamento(tipo, chiaveGiorno(scelto));
    setScelto(null);
    registrato();
  }

  if (giorni.length === 0) return null;
  return (
    <View style={styles.giornoPassato}>
      <Etichetta>Allenamento in un giorno passato</Etichetta>
      <View style={styles.giorni}>
        {giorni.map(g => {
          const attivo = scelto?.getTime() === g.getTime();
          return (
            <Pressable
              key={g.getTime()}
              onPress={() => setScelto(attivo ? null : g)}
              accessibilityRole="button"
              accessibilityLabel={dataEstesa(g)}
              accessibilityState={{ selected: attivo }}
              style={[styles.giorno, { borderColor: attivo ? tema.accento : tema.linea, backgroundColor: attivo ? tema.accento : 'transparent' }]}
            >
              <Text style={[styles.giornoTesto, { color: attivo ? tema.fondo : tema.attenuato }]}>
                {dataEstesa(g).slice(0, 3)} {g.getDate()}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {scelto && (
        <View style={styles.giorni}>
          {ALLENAMENTI.map(a => (
            <Pressable
              key={a.tipo}
              onPress={() => registra(a.tipo)}
              accessibilityRole="button"
              accessibilityLabel={`${a.nome} nel giorno scelto`}
              style={[styles.giorno, { borderColor: tema.linea }]}
            >
              <Text style={[styles.giornoTesto, { color: tema.inchiostro }]}>{a.nome}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  spazio: { height: 12 },
  sezione: { marginTop: 20, marginBottom: 12 },
  testata: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 20 },
  freccia: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  frecciaTesto: { fontFamily: font.serif, fontSize: 28 },
  riga: { marginBottom: 16 },
  rigaTesto: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  nome: { fontFamily: font.serif, fontSize: 16, flex: 1, flexShrink: 1 },
  valore: { fontFamily: font.sans, fontSize: 13 },
  binario: { height: 4, borderRadius: 4, overflow: 'hidden' },
  barra: { height: 4, borderRadius: 4 },
  allenamenti: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 4 },
  allenamento: { fontFamily: font.sansMedio, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase' },
  giornoPassato: { marginTop: 8, marginBottom: 24 },
  giorni: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  giorno: { borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  giornoTesto: { fontFamily: font.sansMedio, fontSize: 12 },
  trackerTitolo: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 22, letterSpacing: -0.4, flex: 1, textAlign: 'center' },
  trackerVuota: { color: o.attenuato, fontFamily: o.font, fontSize: 15, lineHeight: 24, marginBottom: 16 },
  tracker: { gap: 14 },
  trackerRiga: { flexDirection: 'row', alignItems: 'center' },
  trackerNome: { width: 104 },
  trackerEtichetta: { color: o.inchiostro, fontFamily: o.font, fontSize: 15 },
  trackerMinuti: { color: o.attenuato, fontFamily: o.font, fontSize: 13, fontVariant: ['tabular-nums'] },
  trackerCella: { flex: 1, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  puntoOggi: { width: 5, height: 5, borderRadius: 3, backgroundColor: o.inchiostro, marginBottom: 4 },
  iniziale: { color: o.attenuato, fontFamily: o.font, fontSize: 13 },
  inizialeOggi: { color: o.inchiostro, fontFamily: o.titolo },
  trackerPerTipo: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 },
  storico: { gap: 6, marginTop: 4, marginBottom: 20 },
  storicoData: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 15, lineHeight: 24 },
  storicoRiga: { color: o.inchiostro, fontFamily: o.font, fontSize: 15, lineHeight: 24 },
  storicoVuoto: { color: o.attenuato, fontFamily: o.font, fontSize: 15, lineHeight: 24 },
  segno: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: o.attenuato },
  segnoPieno: { backgroundColor: o.inchiostro, borderColor: o.inchiostro }
});
