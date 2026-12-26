import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { aggiornaPreset, cancellaPreset, creaPreset, DatiPreset, elencaPreset, Preset } from '@/lib/preset';
import { annotaSessione, registraEmozioniFinali, salvaSessione } from '@/lib/sessioni';
import { leggiOsservazioneSintonia } from '@/lib/sintonia';
import { etichetteApprovate, type Etichetta } from '@/lib/consiglio';
import { VOCI_KB } from '@/lib/consiglioDelGiorno';
import { chiaveGiorno } from '@/lib/data';
import { apriSessioneSonora, DipendenzeSuono, dipendenzeExpo, SessioneSonora } from '@/lib/suono';
import { avvia, effettivoSec, ferma, pausa, riprendi, scaduto, StatoTimer } from '@/lib/timer';
import { Bottone } from '@/ui/Bottone';
import { ElencoPreset } from '@/ui/ElencoPreset';
import { ModuloPreset } from '@/ui/ModuloPreset';
import { AnteprimaMattino, CollegamentoPratica, Mattino } from '@/ui/Mattino';
import { SchermoOrganico } from '@/ui/organica/SchermoOrganico';
import { Azione } from '@/ui/organica/Azione';
import { organica as o } from '@/ui/organica/tokens';
import { IconaFamiglia } from '@/ui/IconaFamiglia';
import { Corpo } from '@/ui/Testi';
import { font, useTema } from '@/ui/tema';
import { passoCorrente, sequenzaMattino, tempoPasso } from '@/lib/mattino';
import { schedaPerId } from '@/lib/archivio';
import { linkWeb } from '@/lib/pratichePersonali';
import { cambioDaYoutube, idYoutube, sceltaAutoguarigione, testoErroreVideo } from '@/lib/youtube';
import { PlayerYoutube } from '@/ui/PlayerYoutube';
import { FrequencySetter } from '@/ui/FrequencySetter';
import { Galassia } from '@/ui/Galassia';
import { useSchermoCompatto } from '@/ui/useSchermoCompatto';

const PROPOSTE_MIN = [10, 15, 30];
const EMOZIONI = etichetteApprovate(VOCI_KB).stati;

type Fase = 'scelta' | 'in_corso' | 'dopo';

function orologio(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

const minutiDi = (p?: Preset) => (p?.durataSec ? Math.max(1, Math.round(p.durataSec / 60)) : 15);

export function Pratica({ ora = Date.now, alTermine, preset, suono = dipendenzeExpo }: { ora?: () => number; alTermine?: () => void; preset?: Preset; suono?: DipendenzeSuono }) {
  const { compatto } = useSchermoCompatto();
  const tema = useTema();
  const [scelto, setScelto] = useState<Preset | undefined>(preset);
  const [minuti, setMinuti] = useState(minutiDi(preset));
  const [fase, setFase] = useState<Fase>('scelta');
  const [timer, setTimer] = useState<StatoTimer | null>(null);
  const [istante, setIstante] = useState(ora());
  const [idSessione, setIdSessione] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [emozioni, setEmozioni] = useState<Etichetta[]>([]);
  const emozioniIniziali = useRef<Etichetta[]>([]);
  const [esitoEmozioni, setEsitoEmozioni] = useState<'aperto' | 'salvato' | 'saltato'>('aperto');
  const [salvandoSessione, setSalvandoSessione] = useState(false);
  const [salvandoEmozioni, setSalvandoEmozioni] = useState(false);
  const [errorePratica, setErrorePratica] = useState<string | null>(null);
  const preparando = useRef(false);
  const registrando = useRef(false);
  const terminato = useRef(false);
  const sonora = useRef<SessioneSonora | null>(null);
  const timerCorrente = useRef<StatoTimer | null>(null);
  timerCorrente.current = timer;
  const [modulo, setModulo] = useState<'nuovo' | 'modifica' | null>(null);
  const [versione, setVersione] = useState(0);
  const [tuttiPreset, setTuttiPreset] = useState<Preset[]>([]);
  // Il codice dell'errore del player (null se senza codice), da riferire dopo una prova sul telefono.
  const [videoRifiutato, setVideoRifiutato] = useState<{ codice: number | null } | null>(null);
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (!preset) return;
    setScelto(preset);
    setMinuti(minutiDi(preset));
  }, [preset]);

  // La scelta tra corta e lunga serve solo con un preset dell'Autoguarigione: solo allora si leggono i preset.
  const inAutoguarigione = scelto?.famiglia === 'autoguarigione';
  useEffect(() => {
    if (!inAutoguarigione) return;
    let attivo = true;
    elencaPreset().then(elenco => attivo && setTuttiPreset(elenco ?? []), () => {});
    return () => {
      attivo = false;
    };
  }, [versione, inAutoguarigione]);
  const autoguarigione = inAutoguarigione ? sceltaAutoguarigione(tuttiPreset) : {};

  function scegli(p: Preset) {
    setScelto(p);
    setMinuti(minutiDi(p));
    setModulo(null);
  }

  async function salvaPreset(dati: DatiPreset) {
    if (modulo === 'modifica' && scelto) {
      await aggiornaPreset(scelto.id, dati);
      setScelto({ ...dati, id: scelto.id });
    } else {
      setScelto({ ...dati, id: await creaPreset(dati) });
    }
    setModulo(null);
    setVersione(v => v + 1);
  }

  async function eliminaPreset() {
    if (!scelto) return;
    await cancellaPreset(scelto.id);
    setScelto(undefined);
    setModulo(null);
    setVersione(v => v + 1);
  }

  const termina = useCallback(
    async (t: StatoTimer) => {
      if (terminato.current) return;
      terminato.current = true;
      sonora.current?.chiudi();
      const fermo = ferma(t, ora());
      setTimer(fermo);
      setSalvandoSessione(true);
      setFase('dopo');
      const scheda = scelto?.praticaId ? schedaPerId(scelto.praticaId)?.scheda : undefined;
      const info = scelto ? {
        tipo: typeof scheda?.tipo === 'string' ? scheda.tipo : 'meditazione',
        presetId: scelto.id,
        nome: scelto.nome,
        ...(scheda?.tipo_voce === 'pratica' ? { praticaId: scheda.id } : {})
      } : { tipo: 'meditazione' };
      try { setIdSessione(await salvaSessione(fermo, { ...info, emozioniPrima: emozioniIniziali.current })); }
      catch { setErrorePratica('Non riesco a salvare la sessione.'); }
      finally { setSalvandoSessione(false); }
    },
    [ora, scelto]
  );

  useEffect(() => {
    if (fase !== 'in_corso' || !timer) return;
    const intervallo = setInterval(() => {
      const adesso = ora();
      setIstante(adesso);
      sonora.current?.battito(adesso);
    }, 1000);
    return () => clearInterval(intervallo);
  }, [fase, timer, ora]);

  useEffect(() => () => sonora.current?.chiudi(), []);

  function impostaPausa(inPausa: boolean) {
    setTimer(t => {
      if (!t || t.pause.some(p => p.a === undefined) === inPausa) return t;
      return inPausa ? pausa(t, ora()) : riprendi(t, ora());
    });
  }

  function alternaPausa() {
    if (inPausa) sonora.current?.riprendi();
    else sonora.current?.pausa();
    impostaPausa(!inPausa);
  }

  const inPausa = timer?.pause.some(p => p.a === undefined) ?? false;
  const tempoRestante = timer ? orologio(Math.max(0, timer.durataSec - effettivoSec(timer, istante))) : '';
  const sequenza = sequenzaMattino(scelto ? { ...scelto, durataSec: (fase === 'in_corso' ? timer?.durataSec : minuti * 60) } : undefined);
  const passo = timer ? passoCorrente(sequenza, effettivoSec(timer, istante)) : null;
  const link = scelto?.link ?? (scelto?.praticaId ? schedaPerId(scelto.praticaId)?.scheda.link : undefined);
  const collegamento = typeof link === 'string' && linkWeb(link) ? link : null;
  const titoloLink = collegamento && /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(collegamento) ? 'Apri YouTube' : 'Apri link esterno';
  // Un video YouTube si guarda incorporato in Pratica, insieme al timer; gli altri link restano esterni.
  const video = collegamento ? idYoutube(collegamento) : null;
  const videoInSessione = video && !videoRifiutato ? video : null;

  async function inizia() {
    if (preparando.current) return;
    preparando.current = true;
    const osservazione = await leggiOsservazioneSintonia(chiaveGiorno(new Date(ora()))).catch(() => null);
    emozioniIniziali.current = (osservazione?.stati ?? []).map(({ id, nome }) => ({ id, nome }));
    setEmozioni(emozioniIniziali.current);
    preparando.current = false;
    terminato.current = false;
    registrando.current = false;
    setSalvandoEmozioni(false);
    setEsitoEmozioni('aperto');
    setErrorePratica(null);
    setVideoRifiutato(null);
    const adesso = ora();
    const nuovo = avvia(minuti * 60, adesso);
    setTimer(nuovo);
    timerCorrente.current = nuovo;
    sonora.current?.chiudi();
    // Il battito arriva dall'intervallo o, a schermo bloccato, dal lettore nativo: chi arriva prima chiude.
    sonora.current = apriSessioneSonora(
      {
        titolo: scelto?.nome ?? 'Pratica',
        campana: scelto?.campana ?? true,
        // Con il video la campana suona accanto, senza togliergli il fuoco audio.
        condivisa: video !== null,
        scaduto: a => timerCorrente.current !== null && scaduto(timerCorrente.current, a),
        alScadere: () => {
          alTermine?.();
          if (timerCorrente.current) termina(timerCorrente.current);
        },
        alPausaDiSistema: impostaPausa
      },
      suono
    );
    setIstante(adesso);
    setIdSessione(null);
    setNota('');
    setFase('in_corso');
  }

  async function registra() {
    if (!idSessione || registrando.current) return;
    registrando.current = true;
    setSalvandoEmozioni(true);
    setErrorePratica(null);
    try {
      await registraEmozioniFinali(idSessione, emozioni, new Date(ora()));
      await annotaSessione(idSessione, { nota: nota.trim() || undefined });
      setEsitoEmozioni('salvato');
    } catch { setErrorePratica('Non riesco a salvare le emozioni. Le scelte restano qui.'); }
    finally { registrando.current = false; setSalvandoEmozioni(false); }
  }

  function salvaNota() {
    if (idSessione) void annotaSessione(idSessione, { nota: nota.trim() || undefined }).catch(() => setErrorePratica('Non riesco a salvare la nota.'));
  }

  const controlliTimer = fase === 'in_corso' && timer ? <View style={[styles.controlli, !video && { paddingTop: 30 }, compatto && { paddingTop: 0, marginTop: 0, flexWrap: 'wrap', gap: 16 }]}>
    <Azione testo={inPausa ? 'Ripresa' : 'Pausa'} style={{ minWidth: 132 }} onPress={alternaPausa} />
    <Pressable accessibilityRole="button" onPress={() => termina(timer)} style={styles.fine}><Text style={styles.fineTesto}>Fine</Text></Pressable>
  </View> : null;

  return (
    <SchermoOrganico pagina="Pratica" timer={fase !== 'scelta'} piede={compatto ? controlliTimer : undefined}>

      {fase === 'scelta' && (
        <View style={[styles.scelta, compatto && { paddingTop: 8 }]}>
          <Text accessibilityRole="header" style={styles.titolo}>Il tuo tempo.</Text>
          <Text style={styles.etichetta} accessibilityLabel={scelto ? `preset scelto: ${scelto.nome}` : undefined}>{scelto?.nome ?? 'Timer libero'}</Text>
          {autoguarigione.corta && autoguarigione.lunga && (
            <View style={styles.proposte}>
              {([['corta', autoguarigione.corta], ['lunga', autoguarigione.lunga]] as const).map(([testo, p]) => (
                <Pressable key={testo} accessibilityRole="button" accessibilityLabel={`Autoguarigione ${testo}`} accessibilityState={{ selected: p.id === scelto?.id }} onPress={() => scegli(p)} style={[styles.proposta, p.id === scelto?.id && styles.propostaAttiva]}>
                  <Text style={[styles.minuti, p.id === scelto?.id && styles.minutiAttivi]}>{testo}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={[styles.durata, compatto && { marginTop: 12, minHeight: 88 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel="un minuto in meno" hitSlop={4} onPress={() => setMinuti(m => Math.max(1, m - 1))} style={styles.passo}><Text style={styles.segno}>−</Text></Pressable>
            <Text accessibilityLabel={`${minuti} minuti`} accessibilityLiveRegion="polite" style={[styles.numero, compatto && { fontSize: 80, lineHeight: 88, letterSpacing: -4 }]}>{minuti}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="un minuto in più" hitSlop={4} onPress={() => setMinuti(m => Math.min(180, m + 1))} style={styles.passo}><Text style={styles.segno}>+</Text></Pressable>
          </View>
          <Text style={styles.unita}>minuti</Text>
          <View style={[styles.proposte, compatto && { marginVertical: 12 }]}>
            {PROPOSTE_MIN.map(m => <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${m} min`} accessibilityState={{ selected: m === minuti }} onPress={() => setMinuti(m)} style={[styles.proposta, m === minuti && styles.propostaAttiva]}><Text style={[styles.minuti, m === minuti && styles.minutiAttivi]}>{m}</Text></Pressable>)}
          </View>
          <Azione testo="Inizio" onPress={inizia} />
          {video && <Corpo attenuato style={{ marginTop: 16 }}>Il video parte con Inizio, qui in Pratica.</Corpo>}
          {collegamento && !video && <View style={{ marginTop: 16, gap: 8 }}>
            <CollegamentoPratica titolo={titoloLink} url={collegamento} />
            <Corpo attenuato>Avvia il timer con Inizio, poi apri il contenuto esterno. I due tempi sono indipendenti.</Corpo>
          </View>}
          <AnteprimaMattino preset={scelto ? { ...scelto, durataSec: minuti * 60 } : undefined} />
          <View style={styles.preset}><IconaFamiglia id={`famiglia-${scelto?.famiglia ?? 'respiro'}`} size={36} coloriOriginali /><Text style={styles.presetNome}>{`${scelto?.nome ?? 'Meditazione'} · ${minuti} min`}</Text></View>
          <View style={styles.riga}>
            <Bottone testo="Nuovo preset" onPress={() => setModulo('nuovo')} />
            {scelto && <Bottone testo="Modifica preset" onPress={() => setModulo('modifica')} />}
          </View>
          {modulo && (
            <ModuloPreset
              key={modulo}
              iniziale={modulo === 'modifica' ? scelto : undefined}
              durataSec={minuti * 60}
              onSalva={salvaPreset}
              onElimina={modulo === 'modifica' ? eliminaPreset : undefined}
            />
          )}
          <Mattino onScegli={p => { scegli(p); setVersione(v => v + 1); }} />
          <ElencoPreset onScegli={scegli} versione={versione} />
        </View>
      )}

      {fase === 'in_corso' && timer && (
        <View style={[styles.timer, compatto && { minHeight: 0, paddingTop: 8, paddingBottom: 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Torna alla pratica" onPress={() => termina(timer)} style={styles.indietro}><Text style={styles.fineTesto}>‹ Pratica</Text></Pressable>
          <Text selectable style={sequenza.length ? styles.titoloTimer : styles.mantra}>{sequenza.length ? 'Un movimento alla volta.' : '“Se è per me, mostrami i segni.\nSe non lo è, togli il desiderio dal mio cuore.”'}</Text>
          {!video && <View testID="sfera-pratica" style={{ alignSelf: 'stretch', paddingTop: compatto ? 8 : 18 }}><Galassia stati={emozioniIniziali.current.map(e => e.id)} pausa={inPausa} altezza={compatto ? 112 : undefined} /></View>}
          <Text accessibilityRole="timer" accessibilityLabel={`Tempo restante, ${tempoRestante}`} style={[styles.orologio, !video ? { marginTop: 18 } : sequenza.length > 0 ? { marginTop: 48 } : null, compatto && { fontSize: 60, lineHeight: 68, marginTop: 12 }]}>{tempoRestante}</Text>
          <Text style={styles.notaTimer}>{inPausa ? 'In pausa' : scelto?.nome ?? 'Meditazione'}</Text>
          {passo && <View style={{ alignSelf: 'stretch', gap: 12, paddingTop: 30 }}>
            <Text accessibilityLiveRegion="polite" accessibilityLabel={`Esercizio ${passo.indice + 1} di ${sequenza.length}: ${passo.nome}`} style={styles.titoloTimer}>{passo.nome}</Text>
            <Corpo>{passo.nota}</Corpo>
            <Text accessibilityLabel={`Tempo esercizio restante, ${tempoPasso(passo.restante)}`} style={styles.notaTimer}>{`${passo.indice + 1} / ${sequenza.length} · ${tempoPasso(passo.restante)}`}</Text>
          </View>}
          {video && videoRifiutato && <Text style={styles.notaTimer}>{testoErroreVideo(videoRifiutato.codice)}</Text>}
          {videoInSessione && <View style={{ alignSelf: 'stretch', paddingTop: 24 }}>
            <PlayerYoutube
              height={Math.round(((width - (compatto ? 36 : 52)) * 9) / 16)}
              videoId={videoInSessione}
              play={!inPausa}
              onChangeState={stato => {
                const cambio = cambioDaYoutube(stato, inPausa);
                if (cambio) impostaPausa(cambio === 'pausa');
              }}
              onError={codice => setVideoRifiutato({ codice })}
            />
          </View>}
          {collegamento && !video && <View style={{ paddingTop: 24, gap: 8 }}>
            <CollegamentoPratica titolo={titoloLink} url={collegamento} />
            <Corpo attenuato>Il timer continua mentre usi il contenuto esterno.</Corpo>
          </View>}
          {!compatto && controlliTimer}
        </View>
      )}

      {fase === 'dopo' && timer && (
        <>
          <Text style={[styles.orologio, { color: tema.inchiostro }, compatto && { marginTop: 20, fontSize: 60, lineHeight: 68 }]}>{orologio(effettivoSec(timer, timer.fine ?? istante))}</Text>
          <View style={styles.spazio} />
          {idSessione ? (
            <>
              <TextInput
                value={nota}
                onChangeText={setNota}
                onSubmitEditing={salvaNota}
                onBlur={salvaNota}
                placeholder="Una riga, se serve"
                placeholderTextColor={tema.attenuato}
                style={[styles.nota, { color: tema.inchiostro, borderColor: tema.linea }]}
              />
              {esitoEmozioni === 'aperto' ? <FrequencySetter stati={EMOZIONI} zone={[]} scelte={{ stati: emozioni, zone: [] }}
                onAlterna={(_tipo, etichetta) => setEmozioni(attuali => attuali.some(e => e.id === etichetta.id) ? attuali.filter(e => e.id !== etichetta.id) : [...attuali, etichetta])}
                onConferma={() => void registra()} testoConferma="Salva le emozioni" pendente={salvandoEmozioni}
                descrizioneStato={salvandoEmozioni ? 'Salvo le emozioni…' : ''} mostraSfera={!video}
                onSalta={() => { salvaNota(); setEsitoEmozioni('saltato'); }} />
                : <Text style={styles.notaTimer}>{esitoEmozioni === 'salvato' ? 'Emozioni salvate' : 'Lo stato precedente resta invariato'}</Text>}
            </>
          ) : (
            <Corpo attenuato>{salvandoSessione ? 'Salvo la sessione…' : errorePratica ? 'La sessione non è stata salvata.' : 'Meno di due minuti: questa sessione non resta nel Percorso.'}</Corpo>
          )}
          {errorePratica && <Text accessibilityRole="alert" style={styles.notaTimer}>{errorePratica}</Text>}
          <View style={styles.spazioGrande} />
          <Bottone testo="Altra sessione" onPress={() => { if (!salvandoEmozioni && !salvandoSessione) setFase('scelta'); }} />
        </>
      )}
    </SchermoOrganico>
  );
}

const styles = StyleSheet.create({
  mantra: { fontFamily: o.medio, color: o.inchiostro, fontSize: 15, lineHeight: 24, textAlign: 'center', alignSelf: 'center', maxWidth: 310, paddingHorizontal: 8 },
  spazio: { height: 16 },

  spazioGrande: { height: 36 },
  riga: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  scelta: { paddingTop: 20 },
  titolo: { fontFamily: o.titolo, color: o.inchiostro, fontSize: 36, lineHeight: 40, letterSpacing: -1.1, includeFontPadding: false },
  etichetta: { fontFamily: o.font, color: o.attenuato, fontSize: 13, lineHeight: 20, paddingTop: 10, paddingBottom: 10 },
  durata: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 74, minHeight: 150 },
  numero: { fontFamily: o.medio, color: o.inchiostro, fontSize: 108, lineHeight: 108, letterSpacing: -6, fontVariant: ['tabular-nums'], includeFontPadding: false, flexShrink: 1 },
  passo: { width: 44, height: 44, borderRadius: 22, backgroundColor: o.blu, alignItems: 'center', justifyContent: 'center' },
  segno: { fontFamily: o.font, color: o.inchiostro, fontSize: 28, includeFontPadding: false },
  unita: { fontFamily: o.font, color: o.attenuato, fontSize: 15, lineHeight: 23, marginTop: 8, textAlign: 'center' },
  proposte: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginVertical: 45 },
  proposta: { width: 52, minHeight: 44, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  propostaAttiva: { backgroundColor: o.inchiostro },
  minuti: { fontFamily: o.font, fontSize: 15, color: o.inchiostro },
  minutiAttivi: { fontFamily: o.titolo, color: o.blu },
  preset: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 32, paddingBottom: 8 },
  presetNome: { fontFamily: o.font, fontSize: 14, color: o.attenuato, flexShrink: 1 },
  timer: { flex: 1, paddingTop: 18, paddingBottom: 40, minHeight: 635, alignItems: 'center' },
  indietro: { alignSelf: 'stretch', minHeight: 44, justifyContent: 'center' },
  titoloTimer: { fontFamily: o.semibold, color: o.inchiostro, fontSize: 22, letterSpacing: -0.4, marginTop: 18 },
  orologio: { fontFamily: o.medio, color: o.inchiostro, fontVariant: ['tabular-nums'], fontSize: 76, lineHeight: 84, letterSpacing: -4, marginTop: 145, textAlign: 'center' },
  notaTimer: { fontFamily: o.font, color: o.attenuato, fontSize: 13, paddingTop: 14 },
  controlli: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginTop: 'auto', paddingTop: 90 },
  fine: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  fineTesto: { fontFamily: o.font, color: o.attenuato, fontSize: 14 },
  nota: { fontFamily: font.sans, fontSize: 17, borderBottomWidth: 1, paddingVertical: 8 }
});
