import type { EventoCalendario, FonteCalendario } from './calendarioUnificato';
import { dataNelFuso } from './calendarioUnificato';
import { rtuRosenbergTra } from './rtuRosenberg';
import { significatoVerificato } from './letturaDelCielo';
import type { Luogo } from './luogo';
import { sankrantiTra, tithiPurnimaAmavasyaTra } from './vedico';

const GIORNO_MS = 86400000;
const FONTE_LAHIRI: FonteCalendario = {
  testo: 'Ayanāṃśa Lahiri (Chitrapaksha): valori dell’Indian Astronomical Ephemeris riportati in Swiss Ephemeris, appendice E · posizioni con Astronomy Engine',
  url: 'https://www.astro.com/swisseph/swisseph.htm'
};
const FONTE_TITHI: FonteCalendario = {
  testo: 'Tithi del panchanga, come nel Rashtriya Panchang (Positional Astronomy Centre, IMD) · orari confrontati con Drik Panchang · calcolo con Astronomy Engine',
  url: 'https://internal.imd.gov.in/press_release/20250322_pr_3824.pdf'
};
const NOMI_TITHI = { purnima: 'Pūrṇimā', amavasya: 'Amāvasyā' } as const;
const DESCRIZIONI_TITHI = {
  purnima: 'Quindicesimo tithi della metà crescente: l’elongazione della Luna dal Sole va da 168° a 180°.',
  amavasya: 'Trentesimo tithi, ultimo della metà calante: l’elongazione della Luna dal Sole va da 348° a 360°.'
} as const;

// Saṅkrānti, pūrṇimā, amāvasyā (sistema vedico) e schema civile Rosenberg (Ayurveda).
// Ekādaśī e feste restano fuori: le regole di osservanza (alba, scuola Smārta o Vaiṣṇava) non sono ancora documentate.
export function eventiVediciEAyurvedici(da: string, a: string, luogo: Luogo): EventoCalendario[] {
  const { fuso } = luogo;
  const cercaDa = new Date(Date.parse(`${da}T00:00:00Z`) - 2 * GIORNO_MS), cercaFino = new Date(Date.parse(`${a}T00:00:00Z`) + 2 * GIORNO_MS);
  const giorno = (istante: Date) => dataNelFuso(istante, fuso);
  const ora = (istante: Date) => new Intl.DateTimeFormat('it-IT', { timeZone: fuso, dateStyle: 'full', timeStyle: 'short' }).format(istante);
  const nelPeriodo = (inizio: string, fine = inizio) => inizio < a && fine >= da;
  const eventi: EventoCalendario[] = [];

  for (const s of sankrantiTra(cercaDa, cercaFino)) {
    const data = giorno(s.istante);
    if (!nelPeriodo(data)) continue;
    eventi.push({
      id: `vedico:sankranti:${s.longitudine}:${s.istante.toISOString()}`, sistema: 'vedico', nome: `${s.rasi} saṅkrānti`, data,
      istanteUtc: s.istante.toISOString(), fuso, fonte: FONTE_LAHIRI, stato: 'VERIFICATA',
      descrizione: `Il Sole entra nel rāśi ${s.rasi} dello zodiaco siderale, a ${s.longitudine}° di longitudine siderale. È l’istante astronomico dell’ingresso; il significato rituale richiede una fonte distinta.`,
      convenzione: `Ingresso siderale del Sole geocentrico apparente, ayanāṃśa Lahiri (Chitrapaksha) vero. Giorno civile a ${luogo.nome} (${fuso}). Il giorno di osservanza in India segue regole locali e non è dedotto.`
    });
  }

  for (const t of tithiPurnimaAmavasyaTra(cercaDa, cercaFino)) {
    const data = giorno(t.inizio), fine = giorno(t.fine);
    if (!nelPeriodo(data, fine)) continue;
    eventi.push({
      id: `vedico:${t.tipo}:${t.inizio.toISOString()}`, sistema: 'vedico', nome: `${NOMI_TITHI[t.tipo]} · intervallo del tithi`, data,
      finoAl: fine === data ? undefined : fine, istanteUtc: t.inizio.toISOString(), fuso, fonte: FONTE_TITHI, stato: 'VERIFICATA',
      descrizione: `${DESCRIZIONI_TITHI[t.tipo]} Inizio: ${ora(t.inizio)}. Fine: ${ora(t.fine)}.`,
      convenzione: `Tithi = floor(elongazione / 12°) + 1, elongazione geocentrica; non dipende dall’ayanāṃśa. Orari a ${luogo.nome} (${fuso}). Il giorno di osservanza dipende dall’alba del luogo e dalla tradizione e non è dedotto.`
    });
  }

  for (const r of rtuRosenbergTra(da, a)) {
    const fineInclusa = new Date(Date.parse(`${r.a}T00:00:00Z`) - GIORNO_MS).toISOString().slice(0, 10);
    eventi.push({
      id: `ayurveda:rosenberg:${r.id}:${r.da}`, sistema: 'ayurveda', nome: `${r.nome} · schema Rosenberg`, data: r.da, finoAl: fineInclusa,
      fonte: r.fonte, stato: 'VERIFICATA',
      descrizione: `${significatoVerificato('rtu-rosenberg', r.id) ?? `${r.nome} indica il periodo di ${r.periodo} nello schema di Kerstin Rosenberg.`} Le date sono un riferimento civile, non una misurazione del clima locale.`,
      convenzione: 'Schema di Kerstin Rosenberg, Europäische Akademie für Ayurveda: sei periodi annuali a date civili fisse. Le date finali sono inclusive. Questi confini sono distinti dai saṅkrānti siderali e non cambiano automaticamente con il luogo.'
    });
  }
  return eventi;
}
