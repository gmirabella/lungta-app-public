import type { FaseCiclo } from './fase';

const IGNOTO = 'CONTENUTO_DA_FORNIRE';

type Controindicazione = 'mestruazione' | 'gravidanza' | 'allattamento' | 'postparto' | 'stomaco_pieno' | 'sera';

export type MomentoPropizio =
  | { tipo: 'giorno_lunare'; valori: number[] }
  | { tipo: 'fase_lunare'; valore: Contesto['faseLunare'] }
  | { tipo: 'fase_ciclo'; valore: FaseCiclo }
  | { tipo: 'punto_solare'; valore: string }
  | { tipo: 'navaratri' }
  | { tipo: 'ora'; valore: Contesto['ora'] };

// Forma delle voci di src/kb/kb.json: i campi di sicurezza possono valere CONTENUTO_DA_FORNIRE.
export interface Voce {
  tipo_voce: string;
  id: string;
  nome: string;
  tradizione: string;
  tipo: string;
  stato: string;
  focus?: unknown;
  daEvitareIn?: unknown;
  richiedeTrasmissione?: unknown;
  richiedeIniziazione?: unknown;
  irata?: unknown;
  divinitaId?: string;
  stati?: unknown;
  zone?: unknown;
  temi?: unknown;
  squilibri?: unknown;
  momentiPropizi?: unknown;
}

export interface Contesto {
  giornoLunare: number;
  faseLunare: 'nuova' | 'crescente' | 'piena' | 'calante';
  faseCiclo: FaseCiclo | null;
  ora: 'alba' | 'mattina' | 'sera' | 'notte';
  cercandoAttivamente: boolean;
  allattamento: boolean;
  postparto: boolean;
  stomacoPieno: boolean;
  navaratri: boolean;
  puntoSolare: string | null;
  tradizioniAttive: string[];
  trasmissioni: string[];
  iniziazioni: string[];
  stato: string | null;
  zona: string | null;
  // Tema dell'ultima semina della luna nuova.
  tema: string | null;
  squilibri: string[];
  minutiPerFocus: { corpo: number; mente: number };
  minutiPerTradizione: Record<string, number>;
  allenamentiRecenti: number;
}

export const PESI = {
  stato: 5,
  zona: 5,
  tema: 3,
  squilibrio: 4,
  momentoPropizio: 3,
  equilibrioFocus: 2,
  equilibrioTradizione: 1,
  recuperoDopoAllenamento: 2
} as const;

const TIPI_CANDIDATI = new Set(['pratica', 'rimedio']);

function controindicazioniAttive(c: Contesto): Set<Controindicazione> {
  const attive = new Set<Controindicazione>();
  if (c.faseCiclo === 'mestruale') attive.add('mestruazione');
  if (c.cercandoAttivamente) attive.add('gravidanza');
  if (c.allattamento) attive.add('allattamento');
  if (c.postparto) attive.add('postparto');
  if (c.stomacoPieno) attive.add('stomaco_pieno');
  if (c.ora === 'sera' || c.ora === 'notte') attive.add('sera');
  return attive;
}

function requisitoSoddisfatto(richiesto: unknown, ricevuti: string[], v: Voce): boolean {
  if (richiesto === false) return true;
  if (richiesto !== true) return false;
  return ricevuti.includes(v.divinitaId ?? v.id) || ricevuti.includes(v.id);
}

function ammessa(v: Voce, c: Contesto, attive: Set<Controindicazione>): boolean {
  if (!TIPI_CANDIDATI.has(v.tipo_voce)) return false;
  if (v.stato !== 'verificato') return false;
  if (v.irata !== undefined && v.irata !== false) return false;
  if (!c.tradizioniAttive.includes(v.tradizione)) return false;
  if (v.tipo_voce === 'pratica') {
    if (!requisitoSoddisfatto(v.richiedeIniziazione, c.iniziazioni, v)) return false;
    if (!requisitoSoddisfatto(v.richiedeTrasmissione, c.trasmissioni, v)) return false;
  }
  if (!Array.isArray(v.daEvitareIn)) return attive.size === 0;
  return !v.daEvitareIn.some(ci => attive.has(ci));
}

export function filtra(voci: Voce[], c: Contesto): Voce[] {
  const attive = controindicazioniAttive(c);
  return voci.filter(v => ammessa(v, c, attive));
}

const TIPI_RECUPERO = new Set(['yoga_nidra', 'drenaggio', 'massaggio']);

const elenco = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

function momentoInCorso(m: MomentoPropizio, c: Contesto): boolean {
  switch (m.tipo) {
    case 'giorno_lunare':
      return m.valori.includes(c.giornoLunare);
    case 'fase_lunare':
      return m.valore === c.faseLunare;
    case 'fase_ciclo':
      return m.valore === c.faseCiclo;
    case 'punto_solare':
      return m.valore === c.puntoSolare;
    case 'navaratri':
      return c.navaratri;
    case 'ora':
      return m.valore === c.ora;
  }
}

function focusInDifetto(c: Contesto): 'corpo' | 'mente' | null {
  const { corpo, mente } = c.minutiPerFocus;
  if (corpo === mente) return null;
  return corpo < mente ? 'corpo' : 'mente';
}

export function punteggio(v: Voce, c: Contesto): number {
  let p = 0;
  if (c.stato && elenco(v.stati).includes(c.stato)) p += PESI.stato;
  if (c.zona && elenco(v.zone).includes(c.zona)) p += PESI.zona;
  if (c.tema && elenco(v.temi).includes(c.tema)) p += PESI.tema;
  p += elenco(v.squilibri).filter(s => c.squilibri.includes(s as string)).length * PESI.squilibrio;
  p += (elenco(v.momentiPropizi) as MomentoPropizio[]).filter(m => momentoInCorso(m, c)).length * PESI.momentoPropizio;

  const difetto = focusInDifetto(c);
  if (difetto && elenco(v.focus).includes(difetto)) p += PESI.equilibrioFocus;

  const totale = Object.values(c.minutiPerTradizione).reduce((a, b) => a + b, 0);
  if (totale > 0) p += PESI.equilibrioTradizione * (1 - (c.minutiPerTradizione[v.tradizione] ?? 0) / totale);

  if (c.allenamentiRecenti > 0 && TIPI_RECUPERO.has(v.tipo)) p += PESI.recuperoDopoAllenamento;
  return p;
}

export function candidate(voci: Voce[], c: Contesto, n = 10): Voce[] {
  return filtra(voci, c)
    .map(v => ({ v, p: punteggio(v, c) }))
    .sort((a, b) => b.p - a.p || (a.v.id < b.v.id ? -1 : a.v.id > b.v.id ? 1 : 0))
    .slice(0, n)
    .map(x => x.v);
}
