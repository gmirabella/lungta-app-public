import { giornoLunareDelMattino } from './calendario';
import { chiaveGiorno } from './data';

// Temi della semina: l'elenco è quello del PRD (Ritmo lunare, giorno 30), non della knowledge base.
// Le pratiche si collegano a un tema solo tramite il campo `temi` di una voce con fonte.
export const TEMI_SEMINA = [
  'chiarezza', 'protezione', 'rimozione degli ostacoli', 'prosperità', 'salute', 'creatività', 'radicamento', 'compassione'
] as const;

export const MESE_PASSATO = ['agitato', 'neutro', 'calmo'] as const;

// La scheda resta disponibile per tre giorni dall'apertura: assorbe i giorni saltati e doppi del calendario Phugpa.
const GIORNI_APERTA = 3;

const spostaGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Il giorno apre la semina se è il primo giorno 30 o, quando il 30 è saltato, il primo giorno del nuovo mese lunare.
function apre(d: Date, giornoLunareDi: (d: Date) => number): boolean {
  const oggi = giornoLunareDi(d);
  const ieri = giornoLunareDi(spostaGiorni(d, -1));
  if (ieri === 30) return false;
  return oggi === 30 || oggi < ieri;
}

export function finestraSemina(oggi: Date, giornoLunareDi: (d: Date) => number): { apertura: string } | null {
  for (let k = 0; k < GIORNI_APERTA; k++) {
    const d = spostaGiorni(oggi, -k);
    if (apre(d, giornoLunareDi)) return { apertura: chiaveGiorno(d) };
  }
  return null;
}

// Il giorno lunare di una data si legge al mattino, come nel calendario del Percorso.
const giornoLunareAlMattino = (d: Date) => giornoLunareDelMattino(d).giornoLunare;

export function finestraSeminaDi(oggi: Date): { apertura: string } | null {
  return finestraSemina(oggi, giornoLunareAlMattino);
}
