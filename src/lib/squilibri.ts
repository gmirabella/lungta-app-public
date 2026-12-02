import { giornoLunareDelMattino } from './calendario';
import type { VoceKb } from './consiglio';
import { chiaveGiorno } from './data';

const SEGNAPOSTO = 'CONTENUTO_DA_FORNIRE';

// Il check-in degli squilibri si apre il giorno lunare 8.
const GIORNO = 8;

// La scheda resta disponibile per tre giorni dall'apertura: assorbe i giorni saltati e doppi del calendario Phugpa.
const GIORNI_APERTA = 3;

const spostaGiorni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Il giorno apre gli squilibri se è il primo giorno 8 o, quando l'8 è saltato, il giorno che lo scavalca.
function apre(d: Date, giornoLunareDi: (d: Date) => number): boolean {
  const oggi = giornoLunareDi(d);
  const ieri = giornoLunareDi(spostaGiorni(d, -1));
  if (ieri === GIORNO) return false;
  return oggi === GIORNO || (ieri < GIORNO && oggi > GIORNO);
}

export function finestraSquilibri(oggi: Date, giornoLunareDi: (d: Date) => number): { apertura: string } | null {
  for (let k = 0; k < GIORNI_APERTA; k++) {
    const d = spostaGiorni(oggi, -k);
    if (apre(d, giornoLunareDi)) return { apertura: chiaveGiorno(d) };
  }
  return null;
}

// Il giorno lunare di una data si legge al mattino, come nel calendario del Percorso.
const giornoLunareAlMattino = (d: Date) => giornoLunareDelMattino(d).giornoLunare;

export function finestraSquilibriDi(oggi: Date): { apertura: string } | null {
  return finestraSquilibri(oggi, giornoLunareAlMattino);
}

// Al massimo 5 domande, come deciso nel PRD (Ritmo lunare, giorno 8).
const MASSIMO_DOMANDE = 5;

export interface RispostaSquilibrio {
  testo: string;
  squilibri: string[];
}

export interface DomandaSquilibrio {
  id: string;
  testo: string;
  risposte: RispostaSquilibrio[];
}

const testoValido = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x !== SEGNAPOSTO;

function risposteValide(x: unknown): RispostaSquilibrio[] {
  if (!Array.isArray(x)) return [];
  return x
    .filter(r => testoValido(r?.testo) && Array.isArray(r?.squilibri))
    .map(r => ({ testo: r.testo, squilibri: r.squilibri.filter((s: unknown) => typeof s === 'string') }));
}

// Le domande vengono solo dalla knowledge base, e solo se approvate, nell'ordine in cui compaiono.
export function domandeApprovate(voci: VoceKb[]): DomandaSquilibrio[] {
  const domande: DomandaSquilibrio[] = [];
  for (const v of voci as (VoceKb & { testo?: unknown; risposte?: unknown })[]) {
    if (v.tipo_voce !== 'domanda_squilibrio' || v.stato !== 'verificato' || !testoValido(v.testo)) continue;
    const risposte = risposteValide(v.risposte);
    if (risposte.length > 0) domande.push({ id: v.id, testo: v.testo, risposte });
  }
  return domande.slice(0, MASSIMO_DOMANDE);
}
