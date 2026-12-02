import { e_tilt, MakeTime, SearchMoonPhase, SearchSunLongitude, SunPosition } from 'astronomy-engine';

// Ayanāṃśa Lahiri (Chitrapaksha), scelta dell'utente.
// Valore medio a J2000.0 (1 gennaio 2000, 12h TT): 23°51′25.53″, Indian Astronomical Ephemeris 2019, p. 429,
// riportato in Swiss Ephemeris, appendice E: https://www.astro.com/swisseph/swisseph.htm
// Crescita: precessione generale in longitudine IAU 2006, p_A = 5028.796195″ T + 1.1054348″ T²
// (Capitaine, Wallace e Chapront 2003; IERS Conventions 2010, eq. 5.39), T in secoli giuliani TT da J2000.
// Ayanāṃśa vero = medio + nutazione in longitudine (IAE: "True Ayanamsa = Mean Ayanamsa + Nutation in Longitude").
const AYANAMSA_J2000 = 23 + 51 / 60 + 25.53 / 3600;

export function ayanamsaLahiri(istante: Date, opzioni: { media?: boolean } = {}): number {
  const tempo = MakeTime(istante);
  const T = tempo.tt / 36525;
  const media = AYANAMSA_J2000 + (5028.796195 * T + 1.1054348 * T * T) / 3600;
  return opzioni.media ? media : media + e_tilt(tempo).dpsi / 3600;
}

const GIORNO_MS = 86400000;
const normalizza = (gradi: number) => ((gradi % 360) + 360) % 360;

// Longitudine siderale del Sole: Sole apparente geocentrico (eclittica vera della data) meno ayanāṃśa vero,
// come in Swiss Ephemeris. Coordinate geocentriche, non eliocentriche.
export function longitudineSiderale(istante: Date): number {
  return normalizza(SunPosition(istante).elon - ayanamsaLahiri(istante));
}

export const RASI = ['Meṣa', 'Vṛṣabha', 'Mithuna', 'Karka', 'Siṃha', 'Kanyā', 'Tulā', 'Vṛścika', 'Dhanu', 'Makara', 'Kumbha', 'Mīna'] as const;
export type Rasi = (typeof RASI)[number];
export interface Sankranti { longitudine: number; rasi: Rasi; istante: Date }

function ingresso(longitudine: number, stima: Date): Date {
  let istante = stima;
  for (let i = 0; i < 4; i++) {
    const tropicale = normalizza(longitudine + ayanamsaLahiri(istante));
    const trovato = SearchSunLongitude(tropicale, new Date(istante.getTime() - 5 * GIORNO_MS), 10);
    if (!trovato) throw new Error(`Saṅkrānti ${longitudine}° non trovata vicino a ${stima.toISOString()}`);
    istante = trovato.date;
  }
  return istante;
}

// Ingressi siderali del Sole nei dodici rāśi, con istante in [da, a).
export function sankrantiTra(da: Date, a: Date): Sankranti[] {
  const trovate: Sankranti[] = [];
  for (let cursore = da; cursore < a;) {
    const attuale = longitudineSiderale(cursore);
    const longitudine = normalizza((Math.floor(attuale / 30) + 1) * 30);
    const stima = new Date(cursore.getTime() + (normalizza(longitudine - attuale) / 0.9856) * GIORNO_MS);
    const istante = ingresso(longitudine, stima);
    if (istante >= a) break;
    if (istante >= da) trovate.push({ longitudine, rasi: RASI[longitudine / 30], istante });
    cursore = new Date(istante.getTime() + 60000);
  }
  return trovate;
}

export interface TithiNotevole { tipo: 'purnima' | 'amavasya'; inizio: Date; fine: Date }
// Tithi = floor(elongazione / 12°) + 1: pūrṇimā è il 15° tithi (168°–180°), amāvasyā il 30° (348°–360°).
// L'elongazione è la differenza fra le longitudini geocentriche di Luna e Sole: non dipende dall'ayanāṃśa.
const TITHI_NOTEVOLI = [
  { tipo: 'purnima', inizio: 168, fine: 180 },
  { tipo: 'amavasya', inizio: 348, fine: 0 }
] as const;

// Intervalli di tithi che si sovrappongono a [da, a), ordinati per inizio.
export function tithiPurnimaAmavasyaTra(da: Date, a: Date): TithiNotevole[] {
  const trovati: TithiNotevole[] = [];
  for (const tithi of TITHI_NOTEVOLI) {
    for (let cerca = new Date(da.getTime() - 2 * GIORNO_MS); cerca < a;) {
      const inizio = SearchMoonPhase(tithi.inizio, cerca, 40)?.date;
      if (!inizio || inizio >= a) break;
      const fine = SearchMoonPhase(tithi.fine, inizio, 3)?.date;
      if (!fine) throw new Error(`Fine del tithi ${tithi.tipo} non trovata dopo ${inizio.toISOString()}`);
      if (fine > da) trovati.push({ tipo: tithi.tipo, inizio, fine });
      cerca = new Date(fine.getTime() + 60000);
    }
  }
  return trovati.sort((x, y) => x.inizio.getTime() - y.inizio.getTime());
}
