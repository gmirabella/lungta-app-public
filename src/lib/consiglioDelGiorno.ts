import { ALLENAMENTI, allenamentiTra, TipoAllenamento } from './allenamenti';
import { puntoSolare } from './astronomia';
import { CALENDARI_KB, giornoLunareDelMattino, giornoSpeciale, navaratri } from './calendario';
import { ultimaSemina, ultimiSquilibri } from './checkIn';
import { ultimoInizioCiclo } from './ciclo';
import { DatiDelGiorno, preparaRichiesta, SceltaEtichette, VoceKb } from './consiglio';
import { chiaveGiorno } from './data';
import { ConsiglioCache, EtichetteConsiglio, leggiConsiglio, salvaConsiglio } from './db';
import { stimaFase } from './fase';
import { leggiImpostazioni } from './impostazioni';
import { KNOWLEDGE } from './kb';
import { qualitaDelMomento } from './qualita';
import { sessioniTra } from './sessioni';
import { chiediConsiglio, RichiestaConsiglio, RispostaConsiglio } from './worker';

export interface Dipendenze {
  leggi: (data: string, etichette?: EtichetteConsiglio) => Promise<ConsiglioCache | null>;
  salva: (data: string, testo: string, praticaIds: string[], etichette?: EtichetteConsiglio) => Promise<void>;
  prepara: (scelta: SceltaEtichette) => Promise<RichiestaConsiglio | null>;
  chiedi: (richiesta: RichiestaConsiglio) => Promise<RispostaConsiglio>;
}

function etichette(scelta: SceltaEtichette): EtichetteConsiglio | undefined {
  if (!scelta.stato && !scelta.zona) return undefined;
  return { ...(scelta.stato ? { statoId: scelta.stato.id } : {}), ...(scelta.zona ? { zonaId: scelta.zona.id } : {}) };
}

// Il consiglio si chiede una volta per giorno ed etichette; il ripiego non si salva, così si riprova alla prossima apertura.
// Con il limite giornaliero esaurito resta visibile il consiglio di base salvato, se c'è.
// Senza candidate restituisce null e non chiama il Worker.
// Due richieste insieme per lo stesso giorno ed etichette (rimontaggio, ritorno sulla tab) condividono la stessa promessa.
const inCorso = new Map<string, Promise<RispostaConsiglio | null>>();

export function calcolaConsiglio(data: string, scelta: SceltaEtichette, d: Dipendenze): Promise<RispostaConsiglio | null> {
  const id = `${data}|${scelta.stato?.id ?? ''}|${scelta.zona?.id ?? ''}`;
  const giaInCorso = inCorso.get(id);
  if (giaInCorso) return giaInCorso;
  const promessa = calcola(data, scelta, d).finally(() => inCorso.delete(id));
  inCorso.set(id, promessa);
  return promessa;
}

async function calcola(data: string, scelta: SceltaEtichette, d: Dipendenze): Promise<RispostaConsiglio | null> {
  const chiave = etichette(scelta);
  const salvato = await d.leggi(data, chiave);
  if (salvato) return { testo: salvato.testo, praticaIds: salvato.praticaIds, ripiego: false };
  const richiesta = await d.prepara(scelta);
  if (!richiesta) return null;
  const risposta = await d.chiedi(richiesta);
  if (risposta.limite && chiave) {
    const base = await d.leggi(data);
    if (base) return { testo: base.testo, praticaIds: base.praticaIds, ripiego: false };
  }
  if (!risposta.ripiego) await d.salva(data, risposta.testo, risposta.praticaIds, chiave);
  return risposta;
}

const spostaGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Allenamenti offline del periodo per tipo: Muay Thai, Sparring e yoga in studio.
export function contaAllenamenti(allenamenti: { data: string; tipo: TipoAllenamento }[]): Record<TipoAllenamento, number> {
  const conteggio = Object.fromEntries(ALLENAMENTI.map(a => [a.tipo, 0])) as Record<TipoAllenamento, number>;
  for (const a of allenamenti) conteggio[a.tipo] += 1;
  return conteggio;
}

// Raccoglie dai dati locali il momento e gli ultimi 7 giorni, oggi compreso.
// Senza `daGiorno`, il periodo sono gli ultimi 7 giorni; lo sguardo della luna piena parte dalla luna nuova.
export async function datiDelGiorno(adesso: Date, daGiorno?: Date): Promise<DatiDelGiorno> {
  const giorno = giornoLunareDelMattino(adesso);
  const domani = spostaGiorni(adesso, 1);
  const da = daGiorno ?? spostaGiorni(adesso, -6);
  const [inizio, impostazioni, sessioni, allenamenti, semina, squilibri] = await Promise.all([
    ultimoInizioCiclo(),
    leggiImpostazioni(),
    sessioniTra(da, domani),
    allenamentiTra(chiaveGiorno(da), chiaveGiorno(domani)),
    ultimaSemina(),
    ultimiSquilibri()
  ]);
  const faseCiclo = stimaFase(inizio, adesso, impostazioni);
  const solare = puntoSolare(adesso);
  // Muay Thai e Sparring contano come recenti se fatti oggi o ieri.
  const ieri = chiaveGiorno(spostaGiorni(adesso, -1));
  return {
    adesso,
    luna: { fase: giorno.fase, giornoLunare: giorno.giornoLunare },
    giornoSpeciale: giornoSpeciale(adesso, giorno.giornoLunare, CALENDARI_KB)?.nome ?? null,
    navaratri: navaratri(adesso, CALENDARI_KB) !== null,
    puntoSolare: { prossimo: solare.prossimo, traGiorni: solare.traGiorni },
    faseCiclo,
    qualitaCiclo: qualitaDelMomento(faseCiclo),
    tradizioniAttive: impostazioni.tradizioniAttive,
    cercandoAttivamente: impostazioni.cercandoAttivamente,
    sessioni,
    allenamenti: contaAllenamenti(allenamenti),
    allenamentiRecenti: allenamenti.filter(a => a.data >= ieri).length,
    semina: semina?.semina ?? null,
    squilibri,
    temaCorsoYoga: impostazioni.temaCorsoYoga
  };
}

export const VOCI_KB = KNOWLEDGE.voci as VoceKb[];

export function consiglioDiOggi(adesso: Date, scelta: SceltaEtichette, voci: VoceKb[] = VOCI_KB): Promise<RispostaConsiglio | null> {
  return calcolaConsiglio(chiaveGiorno(adesso), scelta, {
    leggi: leggiConsiglio,
    salva: salvaConsiglio,
    prepara: async s => preparaRichiesta(voci, await datiDelGiorno(adesso), s),
    chiedi: chiediConsiglio
  });
}
