import { SearchSunLongitude, SunPosition } from 'astronomy-engine';

// Passaggi del Sole per multipli di `passo` gradi di longitudine eclittica geocentrica apparente
// (equinozio vero della data). SunPosition e SearchSunLongitude sono geocentrici; EclipticLongitude no.
export interface AttraversamentoSolare { longitudine: number; istante: Date }

const GIORNO_MS = 86_400_000;

function prossimo(longitudine: number, da: Date): Date {
  // La ricerca può saltare un passaggio molto vicino all'inizio: si parte qualche giorno prima e si scarta l'eventuale precedente.
  const prima = SearchSunLongitude(longitudine, new Date(da.getTime() - 5 * GIORNO_MS), 40);
  if (prima && prima.date >= da) return prima.date;
  const dopo = SearchSunLongitude(longitudine, new Date((prima?.date ?? da).getTime() + GIORNO_MS), 400);
  if (!dopo) throw new Error(`Longitudine solare ${longitudine}° non trovata`);
  return dopo.date;
}

export function attraversamentiSolari(passo: number, da: Date, a: Date): AttraversamentoSolare[] {
  const risultato: AttraversamentoSolare[] = [];
  let longitudine = (Math.floor(SunPosition(da).elon / passo) * passo) % 360;
  let dal = da;
  for (;;) {
    longitudine = (longitudine + passo) % 360;
    const istante = prossimo(longitudine, dal);
    if (istante >= a) break;
    risultato.push({ longitudine, istante });
    dal = new Date(istante.getTime() + 1000);
  }
  return risultato;
}
