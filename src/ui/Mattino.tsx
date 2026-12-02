import { useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { creaPreset, DatiPreset, elencaPreset, Preset } from '@/lib/preset';
import { PRESET_MATTINO, PRATICHE_MATTINO, sequenzaMattino, tempoPasso } from '@/lib/mattino';
import { presetDaScheda, schedaPerId } from '@/lib/archivio';
import { fonteScheda, presetGiaSalvato } from '@/lib/scheda';
import { Bottone } from './Bottone';
import { Corpo } from './Testi';
import { organica as o } from './organica/tokens';

export function CollegamentoPratica({ titolo, url }: { titolo: string; url: string }) {
  const [errore, setErrore] = useState(false);
  return <View style={{ gap: 8 }}>
    <Bottone testo={titolo} onPress={async () => {
      setErrore(false);
      try { await Linking.openURL(url); } catch { setErrore(true); }
    }} />
    {errore && <Corpo attenuato>Non riesco ad aprire il collegamento. Controlla la connessione e riprova.</Corpo>}
  </View>;
}

export function Mattino({ onScegli }: { onScegli: (preset: Preset) => void }) {
  const madri = schedaPerId('cinque-grandi-madri-riferimenti')?.scheda;
  const [errore, setErrore] = useState(false);
  const [caricamento, setCaricamento] = useState(false);
  const occupato = useRef(false);
  async function scegli(dati: DatiPreset) {
    if (occupato.current) return;
    occupato.current = true;
    setCaricamento(true);
    setErrore(false);
    try {
      const salvato = presetGiaSalvato(dati, await elencaPreset());
      onScegli(salvato ?? { ...dati, id: await creaPreset(dati) });
    } catch { setErrore(true); }
    finally { occupato.current = false; setCaricamento(false); }
  }
  return <View style={{ marginTop: 28, gap: 12 }}>
    <Text accessibilityRole="header" style={{ fontFamily: o.titolo, color: o.inchiostro, fontSize: 24 }}>Il corpo al mattino</Text>
    <Corpo attenuato>Tre percorsi, da 10 o 15 minuti. Esercizi, pause e fonti nella sequenza.</Corpo>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {PRESET_MATTINO.map(p => <Bottone key={p.nome} testo={p.nome} onPress={() => scegli(p)} />)}
    </View>
    {caricamento && <Corpo attenuato>Preparo la sequenza…</Corpo>}
    {errore && <Corpo attenuato>Non riesco a salvare il preset. Tocca di nuovo la sessione per riprovare.</Corpo>}
    {madri && <View style={{ paddingTop: 18, gap: 10 }}>
      <Text accessibilityRole="header" style={{ fontFamily: o.titolo, color: o.inchiostro, fontSize: 24 }}>NgalSo</Text>
      <Bottone testo="Cinque Grandi Madri · YouTube" onPress={() => scegli({ ...presetDaScheda(madri), nome: 'Cinque Grandi Madri · timer personale', modalita: 'timer' })} />
      <Corpo attenuato>Meditazione per l’Ambiente su NgalSo Healing Music, circa 55 minuti. Il timer personale ha una durata libera; non abbrevia il rito. Nomi, corrispondenze e fonti nell’Archivio NgalSo.</Corpo>
    </View>}
  </View>;
}

export function AnteprimaMattino({ preset }: { preset?: Preset }) {
  const passi = sequenzaMattino(preset);
  const scheda = preset?.praticaId && schedaPerId(preset.praticaId)?.scheda;
  if (!scheda || !PRATICHE_MATTINO.some(p => p.id === scheda.id)) return null;
  if (!passi.length) return <Corpo attenuato>Con questa durata usi solo il timer. Scegli 10 o 15 minuti per seguire gli esercizi.</Corpo>;
  const fonte = fonteScheda(scheda);
  return <View style={{ marginVertical: 20, gap: 12 }}>
    <Text accessibilityRole="header" style={{ fontFamily: o.titolo, color: o.inchiostro, fontSize: 24 }}>La sequenza</Text>
    <Corpo>{String(scheda.istruzioni)}</Corpo>
    {passi.map((p, i) => <View key={i} style={{ gap: 4 }}>
      <Text style={{ fontFamily: o.semibold, color: o.inchiostro, fontSize: 16 }}>{`${p.nome} · ${tempoPasso(p.durataSec)}`}</Text>
      <Corpo attenuato>{p.nota}</Corpo>
    </View>)}
    <Corpo attenuato>{fonte.testo}</Corpo>
    {fonte.url && <CollegamentoPratica titolo="Leggi la fonte" url={fonte.url} />}
  </View>;
}
