import { chiaveWorker, type RichiestaConsiglio } from './worker';
import { sintesiLetturaValida, testoLetturaNarrativo } from '../../shared/testoLettura';

export type AmbitoSintonia = 'corpo' | 'mente' | 'spirituale';
export interface RichiestaSintonia {
  versione: 2;
  tipo: 'sintonia';
  confermaId: string;
  contesto: { oggi: RichiestaConsiglio['oggi']; periodo: RichiestaConsiglio['periodo'] };
  selezioni: { stati: Array<{ id: string; nome: string }>; zone: Array<{ id: string; nome: string }> };
  candidati: Record<AmbitoSintonia, RichiestaConsiglio['candidati']>;
}
export interface RispostaSintonia {
  versione: 2;
  tipo: 'sintonia';
  confermaId: string;
  proposte: Record<AmbitoSintonia, null | { testo: string; praticaIds: string[] }>;
}
export type RisultatoSintonia = { risposta: RispostaSintonia | null; errore?: 'limite' | 'servizio' };
const WORKER_URL = process.env.EXPO_PUBLIC_WORKER_URL ?? '';
export async function chiediSintonia(richiesta: RichiestaSintonia): Promise<RisultatoSintonia> {
  if (Object.values(richiesta.candidati).every(c => c.length === 0)) {
    return { risposta: { versione: 2, tipo: 'sintonia', confermaId: richiesta.confermaId, proposte: { corpo: null, mente: null, spirituale: null } } };
  }
  const esito = await inviaAlWorker(richiesta);
  if (esito?.status === 429) return { risposta: null, errore: 'limite' };
  const risposta = esito ? validaRisposta(esito.dati, richiesta) : null;
  return risposta ? { risposta } : { risposta: null, errore: 'servizio' };
}


const AMBITI: AmbitoSintonia[] = ['corpo', 'mente', 'spirituale'];
const oggetto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
function validaRisposta(dati: unknown, richiesta: RichiestaSintonia): RispostaSintonia | null {
  if (!oggetto(dati) || dati.versione !== 2 || dati.tipo !== 'sintonia' || dati.confermaId !== richiesta.confermaId || !oggetto(dati.proposte)) return null;
  const proposte = {} as RispostaSintonia['proposte'];
  for (const ambito of AMBITI) {
    const slot = dati.proposte[ambito];
    if (richiesta.candidati[ambito].length === 0) {
      if (slot !== null) return null;
      proposte[ambito] = null;
      continue;
    }
    if (!oggetto(slot) || typeof slot.testo !== 'string' || !slot.testo.trim() || !Array.isArray(slot.praticaIds) || slot.praticaIds.length !== 1) return null;
    const id = slot.praticaIds[0];
    if (typeof id !== 'string' || !richiesta.candidati[ambito].some(c => c.id === id)) return null;
    proposte[ambito] = { testo: slot.testo, praticaIds: [id] };
  }
  return { versione: 2, tipo: 'sintonia', confermaId: richiesta.confermaId, proposte };
}

// Fatto pubblico della lettura: elenco chiuso di campi, gli stessi validati dal Worker.
export interface FattoLettura {
  id: string; testo: string; fonte: string;
  sistema?: string; titolo?: string; convenzione?: string; significato?: string; fonteSignificato?: string;
}
export interface RichiestaLetturaGiorno {
  versione: 2; tipo: 'lettura_giorno'; giornoLocale: string; fuso: string;
  fatti: FattoLettura[];
}
export interface RispostaLetturaGiorno {
  versione: 2; tipo: 'lettura_giorno'; testo: string; sintesi?: string; fonteIds: string[];
}
export async function chiediLetturaGiorno(richiesta: RichiestaLetturaGiorno): Promise<RispostaLetturaGiorno | null> {
  const esito = await inviaAlWorker(richiesta);
  const dati = esito?.dati;
  if (!oggetto(dati) || dati.versione !== 2 || dati.tipo !== 'lettura_giorno' || !testoLetturaNarrativo(dati.testo) || !Array.isArray(dati.fonteIds) || dati.fonteIds.length === 0 || !dati.fonteIds.every(id => typeof id === 'string' && richiesta.fatti.some(f => f.id === id))) return null;
  if (dati.sintesi !== undefined && !sintesiLetturaValida(dati.sintesi)) return null;
  return { versione: 2, tipo: 'lettura_giorno', testo: dati.testo, fonteIds: [...new Set(dati.fonteIds)],
    ...(dati.sintesi !== undefined ? { sintesi: dati.sintesi as string } : {}) };
}

// La rete è un confine unico per i due contratti: stesso timeout, nessun retry o log.
async function inviaAlWorker(richiesta: RichiestaSintonia | RichiestaLetturaGiorno): Promise<{ status: number; dati: unknown } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const risposta = await fetch(`${WORKER_URL}/consiglio`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lungta-Key': await chiaveWorker() },
      body: JSON.stringify(richiesta), signal: controller.signal
    });
    return { status: risposta.status, dati: risposta.ok ? await risposta.json() : null };
  } catch { return null; }
  finally { clearTimeout(timer); }
}
