import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { correggiUltimoInizioCiclo, ErroreDataCiclo, segnaInizioCiclo, ultimoInizioCiclo } from '@/lib/ciclo';
import { chiaveGiorno } from '@/lib/data';
import { Impostazioni as Valori, leggiImpostazioni, salvaImpostazioni, TRADIZIONI, Tradizione } from '@/lib/impostazioni';
import { Luogo, luogoCorrente, salvaLuogo, validaLuogo } from '@/lib/luogo';
import { Schermo } from '@/ui/Schermo';
import { Bottone } from '@/ui/Bottone';
import { SezioneBackup } from '@/ui/SezioneBackup';
import { Corpo, Etichetta, Titolo } from '@/ui/Testi';
import { font, Tema, useTema } from '@/ui/tema';
import { useSchermoCompatto } from '@/ui/useSchermoCompatto';

const LIMITI = { durataCiclo: [20, 45], durataFlusso: [2, 10] } as const;

function Riga({ children, impila = false }: { children: React.ReactNode; impila?: boolean }) {
  const tema = useTema();
  return <View style={[styles.riga, { borderBottomColor: tema.linea }, impila && { flexDirection: 'column', alignItems: 'stretch', gap: 10 }]}>{children}</View>;
}

function Interruttore({ etichetta, valore, onCambia, tema }: { etichetta: string; valore: boolean; onCambia: (v: boolean) => void; tema: Tema }) {
  return (
    <Riga>
      <Corpo style={styles.testoRiga}>{etichetta}</Corpo>
      <Switch
        accessibilityLabel={etichetta}
        value={valore}
        onValueChange={onCambia}
        trackColor={{ false: tema.linea, true: tema.colli[0] }}
        thumbColor={tema.fondo}
      />
    </Riga>
  );
}

function Durata({ nome, giorni, onCambia, tema }: { nome: string; giorni: number; onCambia: (delta: number) => void; tema: Tema }) {
  const { compatto } = useSchermoCompatto();
  const bottone = (delta: number, segno: string, descrizione: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nome}, un giorno ${descrizione}`}
      onPress={() => onCambia(delta)}
      hitSlop={8}
      style={[styles.passo, { borderColor: tema.linea }]}
    >
      <Text style={[styles.segno, { color: tema.inchiostro }]}>{segno}</Text>
    </Pressable>
  );
  return (
    <Riga impila={compatto}>
      <Corpo style={compatto ? { paddingRight: 0 } : styles.testoRiga}>{nome}</Corpo>
      <View style={styles.durata}>
        {bottone(-1, '−', 'in meno')}
        <Text style={[styles.giorni, { color: tema.inchiostro }]}>{`${giorni} giorni`}</Text>
        {bottone(1, '+', 'in più')}
      </View>
    </Riga>
  );
}

export function Impostazioni({ oggi }: { oggi: Date }) {
  const router = useRouter();
  const tema = useTema();
  const chiave = chiaveGiorno(oggi);
  const [valori, setValori] = useState<Valori | null>(null);
  const [iniziatoOggi, setIniziatoOggi] = useState(false);
  const [ultimoInizio, setUltimoInizio] = useState<string | null>(null);
  const [dataInizio, setDataInizio] = useState('');
  const [salvandoCiclo, setSalvandoCiclo] = useState(false);
  const [esitoCiclo, setEsitoCiclo] = useState('');
  const [erroreCiclo, setErroreCiclo] = useState(false);
  const salvataggioCiclo = useRef(false);
  const coda = useRef(Promise.resolve());
  const [ripristini, setRipristini] = useState(0);

  const aggiornaCiclo = useCallback((ultimo: string | null) => {
    setIniziatoOggi(ultimo === chiave);
    setUltimoInizio(ultimo);
    setDataInizio(ultimo ?? '');
  }, [chiave]);

  useEffect(() => {
    let attivo = true;
    Promise.all([leggiImpostazioni(), ultimoInizioCiclo()]).then(([v, ultimo]) => {
      if (!attivo) return;
      setValori(v);
      aggiornaCiclo(ultimo);
    });
    return () => {
      attivo = false;
    };
  }, [aggiornaCiclo]);

  if (!valori) return <Schermo>{null}</Schermo>;

  // Tutti i salvataggi vanno in fila: ognuno legge e riscrive le impostazioni, due insieme si sovrascriverebbero.
  const inFila = (modifiche: Partial<Valori>, aggiorna: boolean) => {
    coda.current = coda.current
      .then(() => salvaImpostazioni(modifiche))
      .then(v => {
        if (aggiorna) setValori(v);
      })
      .catch(() => {});
    return coda.current;
  };
  const salva = (modifiche: Partial<Valori>) => inFila(modifiche, true);
  // Il testo si salva mentre si scrive, senza ridisegnare il campo.
  const salvaInFila = (modifiche: Partial<Valori>) => inFila(modifiche, false);

  const salvaCiclo = async (operazione: () => Promise<void>) => {
    if (salvataggioCiclo.current) return;
    salvataggioCiclo.current = true;
    setSalvandoCiclo(true);
    setEsitoCiclo('');
    setErroreCiclo(false);
    const salvataggio = coda.current.then(async () => {
      await operazione();
      const [v, ultimo] = await Promise.all([leggiImpostazioni(), ultimoInizioCiclo()]);
      setValori(v);
      aggiornaCiclo(ultimo);
    });
    coda.current = salvataggio.catch(() => {});
    try {
      await salvataggio;
      setEsitoCiclo('Data salvata.');
    } catch (errore) {
      setErroreCiclo(true);
      setEsitoCiclo(errore instanceof ErroreDataCiclo ? errore.message : 'La data non è stata salvata. Puoi riprovare.');
    } finally {
      salvataggioCiclo.current = false;
      setSalvandoCiclo(false);
    }
  };

  const segnaOggi = () => {
    if (!iniziatoOggi) return salvaCiclo(() => segnaInizioCiclo(chiave));
  };

  const cambiaDurata = (campo: 'durataCiclo' | 'durataFlusso', delta: number) => {
    const [min, max] = LIMITI[campo];
    const nuovo = Math.min(max, Math.max(min, valori[campo] + delta));
    if (nuovo !== valori[campo]) salva({ [campo]: nuovo });
  };

  const cambiaTradizione = (id: Tradizione, attiva: boolean) => {
    const resto = valori.tradizioniAttive.filter(t => t !== id);
    salva({ tradizioniAttive: attiva ? [...resto, id] : resto });
  };

  return (
    <Schermo>
      <Etichetta>Lung-ta</Etichetta>
      <View style={styles.spazioPiccolo} />
      <Titolo>Impostazioni</Titolo>

      <View style={styles.sezione}>
        <Etichetta>Ciclo</Etichetta>
        <View style={styles.dataCiclo}>
          <Corpo>Ultimo inizio del ciclo</Corpo>
          <Corpo attenuato style={styles.formatoData}>Anno-mese-giorno · YYYY-MM-DD</Corpo>
          <TextInput
            accessibilityLabel="Ultimo inizio del ciclo (YYYY-MM-DD)"
            accessibilityHint="Data di inizio, anche passata. Anno a quattro cifre, mese e giorno a due cifre."
            value={dataInizio}
            onChangeText={testo => { setDataInizio(testo); setEsitoCiclo(''); }}
            editable={!salvandoCiclo}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={tema.attenuato}
            style={[styles.campo, { color: tema.inchiostro, borderBottomColor: tema.linea }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Salva data del ciclo"
            accessibilityState={{ disabled: salvandoCiclo, busy: salvandoCiclo }}
            disabled={salvandoCiclo}
            onPress={() => salvaCiclo(() => correggiUltimoInizioCiclo(dataInizio, ultimoInizio))}
            style={[styles.salvaData, { borderColor: tema.linea, opacity: salvandoCiclo ? 0.6 : 1 }]}
          >
            <Text style={[styles.testoSalva, { color: tema.inchiostro }]}>{salvandoCiclo ? 'Salvataggio…' : 'Salva data'}</Text>
          </Pressable>
          {esitoCiclo ? <Text selectable accessibilityRole={erroreCiclo ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.esito, { color: tema.inchiostro }]}>{esitoCiclo}</Text> : null}
        </View>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel="Il ciclo è iniziato oggi"
          accessibilityState={{ checked: iniziatoOggi, disabled: salvandoCiclo }}
          disabled={salvandoCiclo}
          onPress={segnaOggi}
        >
          <Riga>
            <Corpo style={styles.testoRiga}>Il ciclo è iniziato oggi</Corpo>
            <View style={[styles.spunta, { borderColor: tema.inchiostro, backgroundColor: iniziatoOggi ? tema.inchiostro : 'transparent' }]}>
              {iniziatoOggi ? <Text style={[styles.segnoSpunta, { color: tema.fondo }]}>✓</Text> : null}
            </View>
          </Riga>
        </Pressable>
        <Durata nome="Durata del ciclo" giorni={valori.durataCiclo} onCambia={d => cambiaDurata('durataCiclo', d)} tema={tema} />
        <Durata nome="Durata del flusso" giorni={valori.durataFlusso} onCambia={d => cambiaDurata('durataFlusso', d)} tema={tema} />
        <Interruttore
          etichetta="Sto cercando attivamente"
          valore={valori.cercandoAttivamente}
          onCambia={v => salva({ cercandoAttivamente: v })}
          tema={tema}
        />
        <Corpo attenuato style={styles.nota}>Si spegne da solo quando inizia il ciclo successivo.</Corpo>
      </View>

      <View style={styles.sezione}>
        <Etichetta>Tradizioni attive</Etichetta>
        {TRADIZIONI.map(t => (
          <Interruttore
            key={t.id}
            etichetta={t.nome}
            valore={valori.tradizioniAttive.includes(t.id)}
            onCambia={v => cambiaTradizione(t.id, v)}
            tema={tema}
          />
        ))}
      </View>

      <View style={styles.sezione}>
        <Etichetta>Corso di yoga</Etichetta>
        <TemaCorso key={ripristini} valore={valori.temaCorsoYoga} onCambia={t => salvaInFila({ temaCorsoYoga: t })} tema={tema} />
        <Corpo attenuato style={styles.nota}>Facoltativo. Se c'è, entra nel consiglio e nello sguardo della luna piena.</Corpo>
      </View>

      <SezioneLuogo key={`luogo-${ripristini}`} tema={tema} />

      <SezioneBackup
        dopoRipristino={() =>
          Promise.all([leggiImpostazioni(), ultimoInizioCiclo()]).then(([v, ultimo]) => {
            setValori(v);
            aggiornaCiclo(ultimo);
            setEsitoCiclo('');
            // Dopo un ripristino il campo del tema e il luogo ripartono dai valori ripristinati.
            setRipristini(n => n + 1);
          })
        }
      />
      <View style={styles.sezione}>
        <Bottone testo="Come l’ho fatto" onPress={() => router.push('/come-l-ho-fatto')} />
      </View>
    </Schermo>
  );
}

function TemaCorso({ valore, onCambia, tema }: { valore: string; onCambia: (t: string) => void; tema: Tema }) {
  const [testo, setTesto] = useState(valore);
  return (
    <TextInput
      accessibilityLabel="Tema del corso di yoga"
      value={testo}
      onChangeText={t => {
        setTesto(t);
        onCambia(t);
      }}
      placeholder="Tema del corso di yoga"
      placeholderTextColor={tema.attenuato}
      style={[styles.campo, { color: tema.inchiostro, borderBottomColor: tema.linea }]}
    />
  );
}

type CampiLuogo = Record<keyof Luogo, string>;
const CAMPI_LUOGO: { campo: keyof Luogo; etichetta: string; tastiera?: 'numbers-and-punctuation' }[] = [
  { campo: 'nome', etichetta: 'Nome del luogo' },
  { campo: 'latitudine', etichetta: 'Latitudine del luogo', tastiera: 'numbers-and-punctuation' },
  { campo: 'longitudine', etichetta: 'Longitudine del luogo', tastiera: 'numbers-and-punctuation' },
  { campo: 'fuso', etichetta: 'Fuso orario del luogo' }
];
const comeTesto = (l: Luogo): CampiLuogo => ({ nome: l.nome, latitudine: String(l.latitudine), longitudine: String(l.longitudine), fuso: l.fuso });

// Luogo condiviso dai calendari: il fuso decide il giorno civile degli eventi astronomici.
function SezioneLuogo({ tema }: { tema: Tema }) {
  const [campi, setCampi] = useState<CampiLuogo | null>(null);
  const [esito, setEsito] = useState('');
  const [errore, setErrore] = useState(false);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    let attivo = true;
    luogoCorrente().then(l => { if (attivo) setCampi(comeTesto(l)); }).catch(() => { if (attivo) { setErrore(true); setEsito('Il luogo non è disponibile.'); } });
    return () => { attivo = false; };
  }, []);

  const salva = async () => {
    if (!campi || salvando) return;
    const verifica = validaLuogo(campi);
    if (!verifica.ok) { setErrore(true); setEsito(verifica.errore); return; }
    setSalvando(true);
    try {
      setCampi(comeTesto(await salvaLuogo(verifica.luogo)));
      setErrore(false);
      setEsito('Luogo salvato.');
    } catch {
      setErrore(true);
      setEsito('Il luogo non è stato salvato. Puoi riprovare.');
    } finally { setSalvando(false); }
  };

  return (
    <View style={styles.sezione}>
      <Etichetta>Luogo dei calendari</Etichetta>
      {campi && <View style={styles.dataCiclo}>
        {CAMPI_LUOGO.map(({ campo, etichetta, tastiera }) => (
          <TextInput
            key={campo}
            accessibilityLabel={etichetta}
            value={campi[campo]}
            onChangeText={testo => { setCampi({ ...campi, [campo]: testo }); setEsito(''); }}
            editable={!salvando}
            autoCapitalize={campo === 'nome' ? 'words' : 'none'}
            autoCorrect={false}
            keyboardType={tastiera}
            placeholder={etichetta}
            placeholderTextColor={tema.attenuato}
            style={[styles.campo, { color: tema.inchiostro, borderBottomColor: tema.linea }]}
          />
        ))}
        <Corpo attenuato style={styles.formatoData}>Gradi decimali, nord ed est positivi. Fuso IANA, per esempio Europe/Rome.</Corpo>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Salva luogo"
          accessibilityState={{ disabled: salvando, busy: salvando }}
          disabled={salvando}
          onPress={salva}
          style={[styles.salvaData, { borderColor: tema.linea, opacity: salvando ? 0.6 : 1 }]}
        >
          <Text style={[styles.testoSalva, { color: tema.inchiostro }]}>{salvando ? 'Salvataggio…' : 'Salva luogo'}</Text>
        </Pressable>
      </View>}
      {esito ? <Text selectable accessibilityRole={errore ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.esito, { color: tema.inchiostro }]}>{esito}</Text> : null}
      <Corpo attenuato style={styles.nota}>Vale per tutti i calendari: date e orari degli eventi seguono questo fuso.</Corpo>
    </View>
  );
}

const styles = StyleSheet.create({
  spazioPiccolo: { height: 12 },
  dataCiclo: { paddingTop: 18, gap: 8 },
  formatoData: { fontSize: 13, lineHeight: 19 },
  salvaData: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderRadius: 22, marginTop: 4 },
  testoSalva: { fontFamily: font.sansMedio, fontSize: 15 },
  esito: { fontFamily: font.sans, fontSize: 14, lineHeight: 21 },
  sezione: { marginTop: 36 },
  riga: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  testoRiga: { flex: 1, paddingRight: 16 },
  durata: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  passo: { minWidth: 44, minHeight: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  segno: { fontFamily: font.sans, fontSize: 18, lineHeight: 20 },
  giorni: { fontFamily: font.sans, fontSize: 15, minWidth: 64, textAlign: 'center' },
  spunta: { width: 24, height: 24, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  segnoSpunta: { fontFamily: font.sansMedio, fontSize: 14 },
  nota: { fontSize: 14, lineHeight: 21, marginTop: 10 },
  campo: { fontFamily: font.sans, fontSize: 15, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth }
});
