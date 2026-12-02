export type FaseCiclo = 'mestruale' | 'follicolare' | 'ovulatoria' | 'luteale';

export interface DurateCiclo {
  durataCiclo: number;
  durataFlusso: number;
}

const GIORNO_MS = 24 * 60 * 60 * 1000;
// La fase luteale dura circa 14 giorni a prescindere dalla durata del ciclo.
const DURATA_LUTEALE = 14;

function giorniTra(inizio: string, oggi: Date): number {
  const [a, m, g] = inizio.split('-').map(Number);
  const da = Date.UTC(a, m - 1, g);
  const a2 = Date.UTC(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
  return Math.round((a2 - da) / GIORNO_MS);
}

export function stimaFase(inizio: string | null, oggi: Date, durate: DurateCiclo): FaseCiclo | null {
  if (!inizio) return null;
  const trascorsi = giorniTra(inizio, oggi);
  if (trascorsi < 0) return null;
  const ovulazione = durate.durataCiclo - DURATA_LUTEALE;
  if (trascorsi < durate.durataFlusso) return 'mestruale';
  if (trascorsi < ovulazione - 1) return 'follicolare';
  if (trascorsi <= ovulazione + 1) return 'ovulatoria';
  return 'luteale';
}
