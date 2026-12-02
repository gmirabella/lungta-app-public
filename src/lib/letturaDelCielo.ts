import kb from '../kb/kb.json';
import { posizioniPlanetarie } from './cieloPlanetario';
import { COPERTURA_PHUGPA, dataTibetana } from './tibetano';
import type { FattoLettura } from './workerSintonia';

interface Riferimento {
  tipo_voce: string; id: string; stato: string; testo?: string; letture?: Record<string, string>;
  fonte?: { testo: string; url?: string };
}
const riferimenti = kb.voci as unknown as Riferimento[];
function riferimento(id: string) {
  return riferimenti.find(v => v.tipo_voce === 'riferimento' && v.id === id && v.stato === 'verificato' && v.fonte?.url?.startsWith('https://'));
}
export function significatoVerificato(id: string, chiave: string): string | undefined {
  return riferimento(id)?.letture?.[chiave];
}
const FONTE_CALCOLO = 'https://github.com/cosinekitty/astronomy';
const FONTE_PHUGPA = 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf';
const NAKSATRA = ['Aśvinī', 'Bharaṇī', 'Kṛttikā', 'Rohiṇī', 'Mṛgaśīrṣa', 'Ārdrā', 'Punarvasu', 'Puṣya', 'Āśleṣā', 'Maghā', 'Pūrva Phālgunī', 'Uttara Phālgunī', 'Hasta', 'Citrā', 'Svātī', 'Viśākhā', 'Anurādhā', 'Jyeṣṭhā', 'Mūla', 'Pūrva Aṣāḍhā', 'Uttara Aṣāḍhā', 'Śravaṇa', 'Dhaniṣṭhā', 'Śatabhiṣaj', 'Pūrva Bhādrapadā', 'Uttara Bhādrapadā', 'Revatī'];
const CLASSI: Record<string, number[]> = {
  fixed: [4, 12, 21, 26], movable: [7, 15, 22, 23, 24], cruel: [2, 10, 11, 20, 25],
  mixed: [3, 16], swift: [1, 8, 13], gentle: [5, 14, 17, 27], sharp: [6, 9, 18, 19]
};

// Posizioni all'istante di riferimento, non ingressi né interpretazioni di un tema natale.
export function fattiAstrologici(istante: Date, giorno: string, sistemi: readonly string[]): FattoLettura[] {
  const fatti: FattoLettura[] = [];
  if ((sistemi.includes('tibetano_phugpa') || sistemi.includes('tibetano_ngalso')) && giorno >= COPERTURA_PHUGPA.da && giorno < COPERTURA_PHUGPA.a) {
    const t = dataTibetana(giorno);
    fatti.push({ id: 'phugpa-giorno', sistema: 'tibetano_phugpa', titolo: 'Il giorno tibetano',
      testo: `Nel calendario tibetano è il ${t.giorno}° giorno del ${t.mese}° mese${t.meseIntercalare ? ' intercalare' : ''}.`,
      fonte: FONTE_PHUGPA, convenzione: 'Data Phugpa secondo Janson; non il tithi astronomico.' });
    const settimana = riferimento('lettura-ngalso-giorni');
    const testo = settimana?.letture?.[String(new Date(`${giorno}T12:00:00Z`).getUTCDay())];
    if (testo) fatti.push({ id: 'ngalso-settimana', sistema: 'tibetano_phugpa', titolo: 'La settimana tibetana', testo,
      fonte: settimana!.fonte!.url!, convenzione: 'Corrispondenza tradizionale settimanale, non posizione astronomica del pianeta e non qualità psicologica del giorno.' });
  }

  if (!sistemi.includes('occidentale') && !sistemi.includes('vedico')) return fatti;
  const posizioni = posizioniPlanetarie(istante);
  if (sistemi.includes('occidentale')) {
    const simboli = riferimento('lettura-occidentale-segni');
    for (const p of posizioni) {
      const significato = p.id === 'luna' ? simboli?.letture?.[p.segnoTropicale] : undefined;
      fatti.push({ id: `${p.id}-occidentale`, sistema: 'occidentale', titolo: `${p.nome} in ${p.segnoTropicale}`,
        testo: `${p.nome === 'Sole' ? 'Il Sole' : p.nome === 'Luna' ? 'La Luna' : p.nome} si trova in ${p.segnoTropicale} nello zodiaco occidentale.`,
        fonte: FONTE_CALCOLO, convenzione: 'Posizione geocentrica tropicale al mezzogiorno del luogo. Non indica un ingresso avvenuto oggi.',
        ...(significato ? { significato: `Nella simbologia occidentale, ${p.segnoTropicale} richiama ${significato.charAt(0).toLowerCase()}${significato.slice(1)}`, fonteSignificato: simboli!.fonte!.url! } : {}) });
    }
  }
  if (sistemi.includes('vedico')) {
    const luna = posizioni.find(p => p.id === 'luna')!;
    const indice = Math.min(26, Math.floor(luna.longitudineSiderale / (360 / 27)));
    const classe = Object.keys(CLASSI).find(c => CLASSI[c].includes(indice + 1))!;
    const mansioni = riferimento('lettura-vedica-mansioni');
    const significato = !['sharp', 'cruel'].includes(classe) ? mansioni?.letture?.[classe] : undefined;
    fatti.push({ id: 'luna-vedica', sistema: 'vedico', titolo: `Luna in ${luna.segnoSiderale} · ${NAKSATRA[indice]}`,
      testo: `Nella lettura vedica la Luna si trova nel rāśi ${luna.segnoSiderale} e nel nakṣatra ${NAKSATRA[indice]}, una delle 27 dimore lunari.`,
      fonte: FONTE_CALCOLO, convenzione: 'Zodiaco siderale Lahiri, 27 settori uguali; posizione al mezzogiorno del luogo, non oroscopo natale né regola di osservanza all’alba.',
      ...(significato ? { significato: `Nel muhūrta, la scelta tradizionale dei tempi, ${significato.charAt(0).toLowerCase()}${significato.slice(1)}`, fonteSignificato: mansioni!.fonte!.url! } : {}) });
  }
  return fatti;
}
