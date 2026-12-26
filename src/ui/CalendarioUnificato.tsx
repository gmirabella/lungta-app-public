import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { dividiPerOggi } from '@/lib/calendarioDalPresente';
import { dataNelFuso, EventoCalendario, eventiCalendario, leggiFiltriCalendario, salvaFiltriCalendario, SistemaCalendario, SISTEMI_CALENDARIO } from '@/lib/calendarioUnificato';
import { chiaveGiorno, giornoEMese } from '@/lib/data';
import { Luogo, luogoCorrente } from '@/lib/luogo';
import { organica as o } from './organica/tokens';

export function CalendarioUnificato({ periodo, adesso }: { periodo: { da: Date; a: Date }; adesso: Date }) {
  const [sistemi, setSistemi] = useState<SistemaCalendario[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [errore, setErrore] = useState('');
  const [eventoId, setEventoId] = useState<string | null>(null);
  const [mostraPassati, setMostraPassati] = useState(false);
  const versione = useRef(0);
  const occupato = useRef(false);
  // Il luogo è condiviso con le Impostazioni: si rilegge insieme ai filtri a ogni ritorno sulla schermata.
  const [luogo, setLuogo] = useState<Luogo | null>(null);
  const carica = useCallback(() => {
    let attivo = true;
    const richiesta = ++versione.current;
    Promise.all([leggiFiltriCalendario(), luogoCorrente()]).then(([v, l]) => {
      if (attivo && versione.current === richiesta) { setSistemi(v); setLuogo(l); setErrore(''); }
    }).catch(() => {
      if (attivo && versione.current === richiesta) setErrore('I filtri non sono disponibili. Puoi riprovare.');
    });
    return () => { attivo = false; };
  }, []);
  useEffect(carica, [carica]);
  useFocusEffect(carica);
  // Dipende dai campi del luogo, non dall'oggetto: la rilettura a ogni ritorno sulla schermata non ricalcola il mese.
  const { nome, latitudine, longitudine, fuso } = luogo ?? {};
  const eventi = useMemo(() => (nome && fuso && latitudine !== undefined && longitudine !== undefined
    ? eventiCalendario(periodo, undefined, fuso, { nome, latitudine, longitudine, fuso }) : []), [periodo, nome, latitudine, longitudine, fuso]);
  const visibili = eventi.filter(e => sistemi?.includes(e.sistema));
  // Il mese corrente parte da oggi nel fuso del luogo; un mese già finito resta completo.
  const mesePassato = !fuso || chiaveGiorno(periodo.a) <= dataNelFuso(adesso, fuso);
  const { correnti, passati } = mesePassato ? { correnti: visibili, passati: [] } : dividiPerOggi(visibili, adesso, fuso);
  useEffect(() => { setEventoId(null); setMostraPassati(false); }, [periodo]);

  async function cambia(id: SistemaCalendario) {
    if (!sistemi || occupato.current) return;
    occupato.current = true;
    ++versione.current;
    setSalvando(true);
    setErrore('');
    const nuovi = sistemi.includes(id) ? sistemi.filter(s => s !== id) : [...sistemi, id];
    try {
      await salvaFiltriCalendario(nuovi);
      setSistemi(nuovi);
    } catch { setErrore('Il filtro non è stato salvato. Puoi riprovare.'); }
    finally { occupato.current = false; setSalvando(false); }
  }

  const riga = (e: EventoCalendario) => {
    const sistema = SISTEMI_CALENDARIO.find(s => s.id === e.sistema)!;
    return <View key={e.id}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${giornoEMese(e.data)} · ${e.nome} · ${sistema.nome}`} accessibilityState={{ expanded: eventoId === e.id }} onPress={() => setEventoId(eventoId === e.id ? null : e.id)} style={styles.evento}>
        <Text style={styles.nomeEvento}>{`${giornoEMese(e.data)} · ${e.nome}`}</Text>
        <Text style={styles.sistema}>{`${sistema.simbolo} ${sistema.nome}${e.finoAl ? ` · fino al ${giornoEMese(e.finoAl)}` : ''}`}</Text>
      </Pressable>
      {eventoId === e.id && <DettaglioEvento evento={e} />}
    </View>;
  };
  const daDefinire = SISTEMI_CALENDARIO.filter(s => s.id !== 'astronomia' && sistemi?.includes(s.id));
  return <View style={styles.radice}>
    <Text accessibilityRole="header" style={styles.titolo}>Calendario</Text>
    {luogo && <Text style={styles.nota}>{`Date e orari calcolati nel fuso del luogo: ${luogo.nome} · ${luogo.fuso}. Le ricorrenze mantengono le date civili della fonte.`}</Text>}
    {sistemi === null && !errore && <Text style={styles.nota}>Lettura dei filtri…</Text>}
    {errore ? <Text accessibilityRole="alert" style={styles.nota}>{errore}</Text> : null}
    {sistemi === null && errore ? <Pressable accessibilityRole="button" onPress={() => carica()} style={styles.filtro}><Text style={styles.testoFiltro}>Riprova</Text></Pressable> : null}
    {sistemi && luogo && <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtri}>
        {SISTEMI_CALENDARIO.map(s => <Pressable key={s.id} accessibilityRole="checkbox" accessibilityLabel={`Mostra ${s.nome}`} accessibilityState={{ checked: sistemi.includes(s.id), disabled: salvando }} disabled={salvando} onPress={() => cambia(s.id)} style={styles.filtro}>
          <Text style={[styles.testoFiltro, !sistemi.includes(s.id) && styles.spento]}>{`${sistemi.includes(s.id) ? '✓ ' : ''}${s.nome}`}</Text>
        </Pressable>)}
      </ScrollView>
      {salvando && <Text accessibilityLiveRegion="polite" style={styles.nota}>Salvataggio filtro…</Text>}
      <Text style={styles.nota}>{SISTEMI_CALENDARIO[0].copertura}</Text>
      {correnti.map(riga)}
      {passati.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Eventi passati" accessibilityState={{ expanded: mostraPassati }} onPress={() => setMostraPassati(m => !m)} style={styles.filtro}>
        <Text style={styles.testoFiltro}>Eventi passati</Text>
      </Pressable>}
      {mostraPassati && passati.map(riga)}
      {correnti.length === 0 && <Text style={styles.nota}>{passati.length ? 'Nessuna voce verificata da oggi alla fine del mese.' : sistemi.length ? 'Nessuna voce verificata disponibile con questi filtri. La copertura può essere incompleta.' : 'Nessun sistema selezionato.'}</Text>}
      {daDefinire.length > 0 && <View style={styles.copertura}>
        <Text style={styles.sottotitolo}>Copertura delle tradizioni</Text>
        {daDefinire.map(s => <Text key={s.id} style={styles.nota}>{`${s.nome} · ${s.copertura}`}</Text>)}
      </View>}
    </>}
  </View>;
}

function DettaglioEvento({ evento }: { evento: EventoCalendario }) {
  const [errore, setErrore] = useState('');
  const istante = evento.istanteUtc && new Intl.DateTimeFormat('it-IT', { timeZone: evento.fuso, dateStyle: 'full', timeStyle: 'short' }).format(new Date(evento.istanteUtc));
  return <View testID="dettaglio-calendario" style={styles.dettaglio}>
    <Text accessibilityRole="header" style={styles.sottotitolo}>{evento.nome}</Text>
    <Text selectable style={styles.descrizione}>{evento.descrizione}</Text>
    {istante && <Text selectable style={styles.nota}>{`${istante} · ${evento.fuso}`}</Text>}
    <Text selectable style={styles.nota}>{evento.convenzione}</Text>
    <Text style={styles.sottotitolo}>{evento.istanteUtc ? 'Fonte del calcolo' : 'Fonte della data'}</Text>
    <Text selectable style={styles.nota}>{evento.fonte.testo}</Text>
    {evento.fonte.url && <Pressable accessibilityRole="link" accessibilityLabel="Apri fonte dell’evento" onPress={() => { setErrore(''); Linking.openURL(evento.fonte.url!).catch(() => setErrore('La fonte non si è aperta. Puoi riprovare.')); }} style={styles.filtro}><Text style={styles.testoFiltro}>Apri fonte ↗</Text></Pressable>}
    {evento.fonteSignificato && <>
      <Text style={styles.sottotitolo}>Fonte del significato</Text>
      <Text selectable style={styles.nota}>{evento.fonteSignificato.testo}</Text>
      {evento.fonteSignificato.url && <Pressable accessibilityRole="link" accessibilityLabel="Apri fonte del significato" onPress={() => { setErrore(''); Linking.openURL(evento.fonteSignificato!.url!).catch(() => setErrore('La fonte non si è aperta. Puoi riprovare.')); }} style={styles.filtro}><Text style={styles.testoFiltro}>Apri fonte ↗</Text></Pressable>}
    </>}
    {errore ? <Text accessibilityRole="alert" style={styles.nota}>{errore}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  radice: { marginTop: 24, marginBottom: 28, gap: 10 },
  titolo: { color: o.inchiostro, fontFamily: o.titolo, fontSize: 24, lineHeight: 32 },
  sottotitolo: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 16, lineHeight: 24 },
  nota: { color: o.attenuato, fontFamily: o.font, fontSize: 13, lineHeight: 20 },
  filtri: { gap: 12 },
  filtro: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 4 },
  testoFiltro: { color: o.inchiostro, fontFamily: o.semibold, fontSize: 14, lineHeight: 22 },
  spento: { color: o.attenuato, opacity: 0.75 },
  evento: { minHeight: 56, justifyContent: 'center', paddingVertical: 8, gap: 3 },
  nomeEvento: { color: o.inchiostro, fontFamily: o.font, fontSize: 15, lineHeight: 24 },
  sistema: { color: o.attenuato, fontFamily: o.font, fontSize: 12, lineHeight: 18 },
  dettaglio: { paddingVertical: 16, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: o.attenuato },
  descrizione: { color: o.inchiostro, fontFamily: o.font, fontSize: 15, lineHeight: 24 },
  copertura: { marginTop: 16, gap: 8 }
});
