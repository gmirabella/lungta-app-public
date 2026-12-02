import { Body, Ecliptic, GeoVector, SunPosition } from 'astronomy-engine';
import { ayanamsaLahiri, RASI } from './vedico';
import type { Rasi } from './vedico';

export type PianetaId = 'sole' | 'luna' | 'mercurio' | 'venere' | 'marte' | 'giove' | 'saturno';

export interface PosizionePlanetaria {
  id: PianetaId;
  nome: string;
  longitudineTropicale: number;
  segnoTropicale: string;
  longitudineSiderale: number;
  segnoSiderale: Rasi;
}

// Dodici settori eclittici di 30°, distinti dalle costellazioni IAU.
const SEGNI = [
  'Ariete', 'Toro', 'Gemelli', 'Cancro', 'Leone', 'Vergine',
  'Bilancia', 'Scorpione', 'Sagittario', 'Capricorno', 'Acquario', 'Pesci'
] as const;

const CORPI = [
  { id: 'sole', nome: 'Sole', corpo: Body.Sun },
  { id: 'luna', nome: 'Luna', corpo: Body.Moon },
  { id: 'mercurio', nome: 'Mercurio', corpo: Body.Mercury },
  { id: 'venere', nome: 'Venere', corpo: Body.Venus },
  { id: 'marte', nome: 'Marte', corpo: Body.Mars },
  { id: 'giove', nome: 'Giove', corpo: Body.Jupiter },
  { id: 'saturno', nome: 'Saturno', corpo: Body.Saturn }
] as const;

// Coordinate geocentriche nell'eclittica vera della data (ECT), in gradi [0, 360).
// GeoVector produce EQJ: Ecliptic applica precessione e nutazione della data.
// true abilita l'aberrazione nei corpi per cui il motore la supporta; il Sole usa
// SunPosition, coerentemente con vedico.ts. La precisione del motore è circa 1′.
// Il siderale sottrae l'ayanāṃśa Lahiri vero, come in vedico.ts: nessuna casa natale.
// https://github.com/cosinekitty/astronomy/tree/master/source/js#geovectorbody-date-aberration--vector
export function posizioniPlanetarie(istante: Date): PosizionePlanetaria[] {
  const ayanamsa = ayanamsaLahiri(istante);
  return CORPI.map(({ id, nome, corpo }) => {
    const longitudineTropicale = corpo === Body.Sun
      ? SunPosition(istante).elon
      : Ecliptic(GeoVector(corpo, istante, true)).elon;
    const longitudineSiderale = ((longitudineTropicale - ayanamsa) % 360 + 360) % 360;
    return {
      id,
      nome,
      longitudineTropicale,
      segnoTropicale: SEGNI[Math.floor(longitudineTropicale / 30)],
      longitudineSiderale,
      segnoSiderale: RASI[Math.floor(longitudineSiderale / 30)]
    };
  });
}
