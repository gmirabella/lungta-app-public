import kb from '../kb/kb.json';
import { calcolaTithi, GiornoLunare, ProssimoPuntoSolare, PuntoSolare, puntoSolare } from './astronomia';
import { chiaveGiorno } from './data';

export const CALENDARI_KB = (kb.voci as unknown as { tipo_voce: string; stato?: string }[]).filter(
  (v): v is VoceCalendario => v.tipo_voce === 'calendario' && v.stato === 'VERIFICATA'
);

export const NOMI_PUNTO_SOLARE: Record<PuntoSolare, string> = {
  equinozio_primavera: 'equinozio di primavera',
  intermedio_primavera: 'metà della primavera',
  solstizio_estate: "solstizio d'estate",
  intermedio_estate: "metà dell'estate",
  equinozio_autunno: "equinozio d'autunno",
  intermedio_autunno: "metà dell'autunno",
  solstizio_inverno: "solstizio d'inverno",
  intermedio_inverno: "metà dell'inverno"
};

const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function testoPuntoSolare({ prossimo, traGiorni }: Pick<ProssimoPuntoSolare, 'prossimo' | 'traGiorni'>): string {
  const nome = NOMI_PUNTO_SOLARE[prossimo];
  if (traGiorni === 0) return `Oggi, ${nome}`;
  if (traGiorni === 1) return `${maiuscola(nome)} domani`;
  return `${maiuscola(nome)} tra ${traGiorni} giorni`;
}

export interface VoceCalendario {
  tipo_voce: 'calendario';
  id: string;
  stato?: 'VERIFICATA' | 'DA_VERIFICARE';
  fonte?: { testo: string; url?: string };
  ricorrenze_mensili?: { giorno_lunare: number; nome: string }[];
  voci?: { id: string; nome: string; tipo: string; data?: string; da?: string; a?: string; descrizione?: string; fonte?: { testo: string; url?: string } }[];
}

export interface GiornoSpeciale {
  nome: string;
  tipo: 'ngalso' | 'navaratri';
}

export function giornoSpeciale(data: Date, giornoLunare: number, calendari: VoceCalendario[]): GiornoSpeciale | null {
  const chiave = chiaveGiorno(data);
  for (const c of calendari) {
    const datata = c.voci?.find(v => v.tipo === 'ngalso' && v.data === chiave);
    if (datata) return { nome: datata.nome, tipo: 'ngalso' };
  }
  for (const c of calendari) {
    const r = c.ricorrenze_mensili?.find(x => x.giorno_lunare === giornoLunare);
    if (r) return { nome: r.nome, tipo: 'ngalso' };
  }
  return null;
}

export function navaratri(data: Date, calendari: VoceCalendario[]): GiornoSpeciale | null {
  const chiave = chiaveGiorno(data);
  for (const c of calendari) {
    const v = c.voci?.find(x => x.tipo === 'navaratri' && x.da && x.a && x.da <= chiave && chiave <= x.a);
    if (v) return { nome: v.nome, tipo: 'navaratri' };
  }
  return null;
}

export interface GiornoNotevole {
  data: string;
  nome: string;
  tipo: 'ngalso' | 'navaratri' | 'solare';
}

// Il giorno lunare tibetano è quello in corso al mattino: si legge alle 6 locali.
export const ORA_DEL_MATTINO = 6;

// Il giorno lunare di una data, letto al mattino: lo stesso per Oggi, la semina e il calendario.
export function giornoLunareDelMattino(d: Date): GiornoLunare {
  return calcolaTithi(new Date(d.getFullYear(), d.getMonth(), d.getDate(), ORA_DEL_MATTINO));
}

const giornoDopo = (d: Date, n = 1) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export function giorniNotevoli(periodo: { da: Date; a: Date }, calendari: VoceCalendario[]): GiornoNotevole[] {
  const giorni: GiornoNotevole[] = [];
  for (let d = new Date(periodo.da); d < periodo.a; d = giornoDopo(d)) {
    const mattino = new Date(d.getFullYear(), d.getMonth(), d.getDate(), ORA_DEL_MATTINO);
    const speciale = giornoSpeciale(mattino, giornoLunareDelMattino(d).giornoLunare, calendari);
    if (speciale) giorni.push({ data: chiaveGiorno(d), nome: speciale.nome, tipo: 'ngalso' });
    const periodoSacro = navaratri(d, calendari);
    const inizia = d.getTime() === periodo.da.getTime() || navaratri(giornoDopo(d, -1), calendari)?.nome !== periodoSacro?.nome;
    if (periodoSacro && inizia) giorni.push({ data: chiaveGiorno(d), nome: periodoSacro.nome, tipo: 'navaratri' });
  }
  for (let p = puntoSolare(periodo.da); p.data < periodo.a; p = puntoSolare(new Date(p.data.getTime() + 60_000))) {
    giorni.push({ data: chiaveGiorno(p.data), nome: maiuscola(NOMI_PUNTO_SOLARE[p.prossimo]), tipo: 'solare' });
  }
  return giorni.sort((x, y) => x.data.localeCompare(y.data));
}
