import { MoonPhase, SearchMoonPhase, SearchSunLongitude } from 'astronomy-engine';

export type PuntoSolare =
  | 'equinozio_primavera'
  | 'intermedio_primavera'
  | 'solstizio_estate'
  | 'intermedio_estate'
  | 'equinozio_autunno'
  | 'intermedio_autunno'
  | 'solstizio_inverno'
  | 'intermedio_inverno';

export interface ProssimoPuntoSolare {
  prossimo: PuntoSolare;
  data: Date;
  traGiorni: number;
}

const GIORNO_MS = 24 * 60 * 60 * 1000;

// SearchSunLongitude salta un evento che cade a pochi giorni dall'inizio della ricerca: si parte 10 giorni prima.
function cercaLongitudine(lon: number, da: Date): Date {
  const t = SearchSunLongitude(lon, da, 370);
  if (!t) throw new Error(`Longitudine solare ${lon}° non trovata entro un anno`);
  return t.date;
}

function prossimaLongitudine(lon: number, da: Date): Date {
  const trovata = cercaLongitudine(lon, new Date(da.getTime() - 10 * GIORNO_MS));
  return trovata >= da ? trovata : cercaLongitudine(lon, new Date(trovata.getTime() + GIORNO_MS));
}

function giorniDiCalendario(da: Date, a: Date): number {
  const mezzanotte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((mezzanotte(a) - mezzanotte(da)) / GIORNO_MS);
}

const LONGITUDINI: [PuntoSolare, number][] = [
  ['equinozio_primavera', 0],
  ['intermedio_primavera', 45],
  ['solstizio_estate', 90],
  ['intermedio_estate', 135],
  ['equinozio_autunno', 180],
  ['intermedio_autunno', 225],
  ['solstizio_inverno', 270],
  ['intermedio_inverno', 315]
];

export function puntoSolare(da: Date): ProssimoPuntoSolare {
  const candidati = LONGITUDINI.map(([prossimo, lon]) => ({ prossimo, data: prossimaLongitudine(lon, da) }));
  const primo = candidati.reduce((a, b) => (b.data < a.data ? b : a));
  return { ...primo, traGiorni: giorniDiCalendario(da, primo.data) };
}

export interface GiornoLunare {
  tithi: number;
  fase: 'crescente' | 'calante';
  giornoLunare: number;
  elongazione: number;
}

export function calcolaTithi(date: Date): GiornoLunare {
  // MoonPhase restituisce l'elongazione eclittica Luna-Sole in gradi, 0 ≤ x < 360.
  const elongazione = MoonPhase(date);
  const tithi = Math.floor(elongazione / 12) + 1;
  return {
    tithi,
    fase: elongazione < 180 ? 'crescente' : 'calante',
    giornoLunare: tithi,
    elongazione
  };
}

export function prossimaLunaPiena(daData: Date): Date | null {
  return SearchMoonPhase(180, daData, 40)?.date ?? null;
}
