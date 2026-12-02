import { giornoLunareDelMattino } from './calendario';
import { leggiSguardo, salvaSguardo, Sguardo } from './checkIn';
import { periodoDellaRichiesta, oggiDellaRichiesta } from './consiglio';
import { datiDelGiorno } from './consiglioDelGiorno';
import { chiaveGiorno } from './data';
import { chiediSguardo, RichiestaSguardo } from './worker';

// Lo sguardo della luna piena resta disponibile per tre giorni dal giorno 15, come la semina dal 30.
const GIORNI_APERTA = 3;
const LUNA_PIENA = 15;
// Un mese lunare non supera i 30 giorni: oltre non si risale.
const MASSIMO_RISALITA = 30;

const spostaGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const giornoLunareAlMattino = (d: Date) => giornoLunareDelMattino(d).giornoLunare;

// Apre il primo giorno 15 o, se il 15 è saltato, il giorno che lo scavalca.
function apre(d: Date, giornoLunareDi: (d: Date) => number): boolean {
  const oggi = giornoLunareDi(d);
  const ieri = giornoLunareDi(spostaGiorni(d, -1));
  if (ieri === LUNA_PIENA) return false;
  return oggi === LUNA_PIENA || (ieri < LUNA_PIENA && oggi > LUNA_PIENA);
}

export function finestraSguardo(oggi: Date, giornoLunareDi: (d: Date) => number): { apertura: string } | null {
  for (let k = 0; k < GIORNI_APERTA; k++) {
    const d = spostaGiorni(oggi, -k);
    if (apre(d, giornoLunareDi)) return { apertura: chiaveGiorno(d) };
  }
  return null;
}

export function finestraSguardoDi(oggi: Date): { apertura: string } | null {
  return finestraSguardo(oggi, giornoLunareAlMattino);
}

// Il primo giorno del mese lunare in corso: si risale finché il giorno lunare non smette di scendere.
export function inizioMeseLunare(d: Date, giornoLunareDi: (d: Date) => number): Date {
  let inizio = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  for (let k = 0; k < MASSIMO_RISALITA; k++) {
    const prima = spostaGiorni(inizio, -1);
    if (giornoLunareDi(prima) > giornoLunareDi(inizio)) break;
    inizio = prima;
  }
  return inizio;
}

export interface DipendenzeSguardo {
  leggi: (apertura: string) => Promise<Sguardo | null>;
  salva: (apertura: string, sguardo: Sguardo) => Promise<Sguardo>;
  prepara: (apertura: string) => Promise<RichiestaSguardo>;
  chiedi: (richiesta: RichiestaSguardo) => Promise<Sguardo | null>;
}

// Uno sguardo per finestra: salvato si rilegge; se l'AI non risponde non si salva e si riprova alla prossima apertura.
// Due richieste insieme per la stessa apertura (rimontaggio, ritorno sulla tab) condividono la stessa promessa.
const inCorso = new Map<string, Promise<Sguardo | null>>();

export function calcolaSguardo(apertura: string | null, d: DipendenzeSguardo): Promise<Sguardo | null> {
  if (!apertura) return Promise.resolve(null);
  const giaInCorso = inCorso.get(apertura);
  if (giaInCorso) return giaInCorso;
  const promessa = (async () => {
    const salvato = await d.leggi(apertura);
    if (salvato) return salvato;
    const sguardo = await d.chiedi(await d.prepara(apertura));
    return sguardo ? d.salva(apertura, sguardo) : null;
  })().finally(() => inCorso.delete(apertura));
  inCorso.set(apertura, promessa);
  return promessa;
}

// La richiesta guarda la prima metà del mese: pratiche e allenamenti dalla luna nuova a oggi, e la semina.
async function preparaSguardo(adesso: Date): Promise<RichiestaSguardo> {
  const dati = await datiDelGiorno(adesso, inizioMeseLunare(adesso, giornoLunareAlMattino));
  return { tipo: 'sguardo', oggi: oggiDellaRichiesta(dati), periodo: periodoDellaRichiesta(dati) };
}

export function sguardoDiOggi(adesso: Date): Promise<Sguardo | null> {
  return calcolaSguardo(finestraSguardoDi(adesso)?.apertura ?? null, {
    leggi: leggiSguardo,
    salva: salvaSguardo,
    prepara: () => preparaSguardo(adesso),
    chiedi: chiediSguardo
  });
}
