import { FaseCiclo } from './fase';

const SEGNAPOSTO = 'CONTENUTO_DA_FORNIRE';
const VIETATO = /\d|mestrual|follicolar|ovulator|luteal/i;

// Il momento del ciclo compare solo come qualità: mai numero del giorno né nome della fase.
export const QUALITA_CICLO: Record<FaseCiclo, string> = {
  mestruale: SEGNAPOSTO,
  follicolare: SEGNAPOSTO,
  ovulatoria: SEGNAPOSTO,
  luteale: SEGNAPOSTO
};

export function qualitaDelMomento(
  fase: FaseCiclo | null,
  qualita: Record<FaseCiclo, string> = QUALITA_CICLO
): string | null {
  if (!fase) return null;
  const testo = qualita[fase];
  if (testo === SEGNAPOSTO || VIETATO.test(testo)) return null;
  return testo;
}
