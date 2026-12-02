import { NextMoonQuarter, SearchMoonQuarter } from 'astronomy-engine';
import { puntoSolare } from './astronomia';
import { CALENDARI_KB, NOMI_PUNTO_SOLARE, VoceCalendario } from './calendario';
import { connessioneCiclo } from './connessione';
import { FONTE_ZODIACO_TROPICALE, ingressiTropicali } from './calendarioOccidentale';
import { FONTE_TERMINI_SOLARI, terminiSolari } from './terminiSolari';
import { chiaveGiorno } from './data';
import { eventiVediciEAyurvedici } from './calendarioVedico';
import { Luogo, LUOGO_PREDEFINITO } from './luogo';
import { OsservanzaPhugpa, ricorrenzePhugpa } from './ricorrenzeTibetane';

export const SISTEMI_CALENDARIO = [
  { id: 'astronomia', nome: 'Astronomia', simbolo: '◐', copertura: 'Fasi lunari e otto punti del ciclo solare, calcolati sul dispositivo.' },
  { id: 'tibetano_phugpa', nome: 'Tibetano (Phugpa)', simbolo: '◎', copertura: 'Losar, i quattro grandi Düchen e i giorni 8, 10, 15, 25 e 30 di ogni mese, calcolati con l’algoritmo Phugpa pubblicato da S. Janson per gli anni tibetani dal 1927 al 2046. Il tithi astronomico non sostituisce queste date.' },
  { id: 'tibetano_ngalso', nome: 'Tibetano · NgalSo', simbolo: '○', copertura: 'La trascrizione del calendario NgalSo è da verificare e resta esclusa finché non è confermata.' },
  { id: 'ayurveda', nome: 'Ayurveda', simbolo: '▽', copertura: 'Sei ṛtu secondo lo schema civile di Kerstin Rosenberg (Europäische Akademie für Ayurveda), con fonte e date fisse. Convenzione autoriale distinta dalle ṛtu siderali indiane; non è una calibrazione del clima locale.' },
  { id: 'cinese', nome: 'Termini solari cinesi', simbolo: '◇', copertura: 'I 24 termini solari, calcolati sul dispositivo e confrontati con le date dell’Hong Kong Observatory.' },
  { id: 'occidentale', nome: 'Astrologia occidentale', simbolo: '△', copertura: 'Ingressi del Sole nei dodici segni dello zodiaco tropicale, calcolati sul dispositivo. Pianeti, stazioni e aspetti non sono inclusi.' },
  { id: 'vedico', nome: 'Calendario vedico', simbolo: '◈', copertura: 'Saṅkrānti con ayanāṃśa Lahiri, pūrṇimā e amāvasyā come intervalli di tithi, nel fuso del luogo. Ekādaśī e feste non sono incluse: le regole di osservanza non sono ancora documentate.' },
  { id: 'ricorrenze_indiane', nome: 'Ricorrenze indiane', simbolo: '○', copertura: 'Copertura parziale: compaiono soltanto le date civili verificate nella knowledge base, con la località della fonte.' }
] as const;
export type SistemaCalendario = (typeof SISTEMI_CALENDARIO)[number]['id'];
export interface FonteCalendario { testo: string; url?: string }
export interface EventoCalendario {
  id: string;
  sistema: SistemaCalendario;
  nome: string;
  data: string;
  finoAl?: string;
  istanteUtc?: string;
  fuso?: string;
  convenzione: string;
  fonte: FonteCalendario;
  // Fonte del significato, quando è distinta da quella del calcolo.
  fonteSignificato?: FonteCalendario;
  descrizione: string;
  stato: 'VERIFICATA';
}

export const SCHEMA_CALENDARIO = `CREATE TABLE IF NOT EXISTS preferenze_calendario (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  sistemi TEXT NOT NULL
);`;
const sistemiNoti = SISTEMI_CALENDARIO.map(s => s.id);
const canonici = (sistemi: readonly string[]): SistemaCalendario[] => sistemiNoti.filter(id => sistemi.includes(id));
const stringhe = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

// La colonna `sistemi` contiene { attivi, visti }: un sistema che non era fra i `visti` al salvataggio
// è nuovo per la persona e risulta attivo; resta spento solo ciò che ha spento lei.
// Il formato precedente era il solo elenco degli attivi, scritto quando gli unici sistemi con voci erano questi:
// gli altri (Phugpa, ayurveda, cinese, occidentale, vedico) si considerano non ancora visti.
const VISTI_FORMATO_PRECEDENTE = ['astronomia', 'tibetano_ngalso', 'ricorrenze_indiane'];
function attiviDaRiga(valore: string): SistemaCalendario[] {
  const letto: unknown = JSON.parse(valore);
  const { attivi, visti } = Array.isArray(letto)
    ? { attivi: stringhe(letto), visti: VISTI_FORMATO_PRECEDENTE }
    : letto && typeof letto === 'object'
      ? { attivi: stringhe((letto as { attivi?: unknown }).attivi), visti: stringhe((letto as { visti?: unknown }).visti) }
      : { attivi: [], visti: [] };
  return sistemiNoti.filter(id => attivi.includes(id) || !visti.includes(id));
}

export async function leggiFiltriCalendario(): Promise<SistemaCalendario[]> {
  const db = await connessioneCiclo();
  await db.execAsync(SCHEMA_CALENDARIO);
  const riga = await db.getFirstAsync<{ sistemi: string }>('SELECT sistemi FROM preferenze_calendario WHERE id = 1');
  if (!riga) return [...sistemiNoti];
  try { return attiviDaRiga(riga.sistemi); } catch { return [...sistemiNoti]; }
}

export async function salvaFiltriCalendario(sistemi: readonly SistemaCalendario[]): Promise<void> {
  const db = await connessioneCiclo();
  await db.execAsync(SCHEMA_CALENDARIO);
  const valore = JSON.stringify({ attivi: canonici(sistemi), visti: sistemiNoti });
  await db.runAsync('INSERT INTO preferenze_calendario (id, sistemi) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET sistemi = excluded.sistemi', [valore]);
}

export const fusoCalendario = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export function dataNelFuso(data: Date, fuso: string): string {
  const parti = new Intl.DateTimeFormat('en', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(data);
  const parte = (tipo: string) => parti.find(p => p.type === tipo)!.value;
  return `${parte('year')}-${parte('month')}-${parte('day')}`;
}
export const fonteCalcolo: FonteCalendario = { testo: 'Astronomy Engine · documentazione del motore', url: 'https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md' };
const FASI = ['Luna nuova', 'Primo quarto', 'Luna piena', 'Ultimo quarto'];
const DESCRIZIONI_FASI = [
  'La Luna si trova nella stessa direzione eclittica del Sole. La fase apre il nuovo ciclo astronomico lunare.',
  'L’elongazione della Luna dal Sole raggiunge 90°: è il primo quarto del ciclo astronomico lunare.',
  'La Luna è opposta al Sole in longitudine eclittica. Il disco visibile è pienamente illuminato.',
  'L’elongazione della Luna dal Sole raggiunge 270°: è l’ultimo quarto del ciclo astronomico lunare.'
];
const LONGITUDINI = { equinozio_primavera: 0, intermedio_primavera: 45, solstizio_estate: 90, intermedio_estate: 135, equinozio_autunno: 180, intermedio_autunno: 225, solstizio_inverno: 270, intermedio_inverno: 315 };
const giornoValido = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

// Astrologia occidentale (slice 09): ingressi del Sole nei segni tropicali, nel fuso del luogo.
function eventiOccidentali(da: Date, a: Date, fuso: string): EventoCalendario[] {
  return ingressiTropicali(da, a).map(({ segno, longitudine, istante }) => ({
    id: `occidentale:ingresso:${longitudine}:${istante.toISOString()}`, sistema: 'occidentale', nome: `Il Sole entra in ${segno.nome}`,
    data: dataNelFuso(istante, fuso), istanteUtc: istante.toISOString(), fuso, fonte: fonteCalcolo, fonteSignificato: FONTE_ZODIACO_TROPICALE,
    convenzione: 'Zodiaco tropicale: longitudine eclittica geocentrica apparente del Sole, equinozio vero della data.',
    descrizione: `Il Sole raggiunge ${longitudine}° di longitudine eclittica ed entra in ${segno.nome}, segno di ${segno.elemento}, ${segno.modalita}. Nello zodiaco tropicale i segni seguono le stagioni a partire dall’equinozio di marzo, non le costellazioni. Un’interpretazione più ampia del segno non è ancora documentata con una fonte.`,
    stato: 'VERIFICATA'
  }));
}

// Termini solari cinesi (slice 11): un passaggio ogni 15° di longitudine solare apparente.
function eventiTerminiSolari(da: Date, a: Date, fuso: string): EventoCalendario[] {
  return terminiSolari(da, a).map(({ termine, longitudine, istante }) => ({
    id: `cinese:termine:${longitudine}:${istante.toISOString()}`, sistema: 'cinese', nome: `${termine.pinyin} · ${termine.italiano}`,
    data: dataNelFuso(istante, fuso), istanteUtc: istante.toISOString(), fuso, fonte: fonteCalcolo, fonteSignificato: FONTE_TERMINI_SOLARI,
    convenzione: 'Termine solare: longitudine eclittica geocentrica apparente del Sole, multipli di 15° dall’equinozio di primavera. L’orario è reso nel fuso del luogo.',
    descrizione: `${termine.hanzi} (${termine.pinyin}), «${termine.italiano}»: termine ${termine.maggiore ? 'maggiore' : 'minore'} a ${longitudine}° di longitudine solare. Secondo l’Hong Kong Observatory i nomi seguono il tempo atmosferico e i lavori agricoli della Cina centrale antica: non descrivono con certezza il clima del luogo scelto.`,
    stato: 'VERIFICATA'
  }));
}

// Calendario tibetano Phugpa (slice 08): date civili del calendario, senza istante né fuso.
const FONTE_PHUGPA: FonteCalendario = { testo: 'S. Janson, «Tibetan Calendar Mathematics», Uppsala 2007, algoritmo Phugpa', url: 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf' };
function convenzionePhugpa({ ricorrenza, dataTibetana: t, caso }: OsservanzaPhugpa): string {
  const data = ricorrenza.id === 'losar' ? 'primo giorno dell’anno tibetano' : `${t.mese}° mese${t.meseIntercalare ? ' intercalare' : ''}, giorno ${t.giorno}`;
  const parti = [`Calendario Phugpa, ${data}. Il giorno tibetano va da alba ad alba: la data civile è quella del calendario e non dipende dal fuso del luogo.`];
  if (caso === 'saltato') parti.push('Il numero di questo giorno è saltato nel calendario: la ricorrenza si osserva il giorno precedente (Janson §11).');
  if (caso === 'doppio') parti.push('Giorno doppio: la ricorrenza si osserva nel primo dei due (Janson §11).');
  if (t.meseIntercalare && ricorrenza.mese !== undefined) parti.push('Il mese ha due occorrenze in quest’anno: le date pubblicate collocano la ricorrenza nella prima, quella intercalare.');
  return parti.join(' ');
}
function eventiTibetani(da: string, a: string): EventoCalendario[] {
  return ricorrenzePhugpa(da, a).map(o => ({
    id: `tibetano_phugpa:${o.ricorrenza.id}:${o.dataTibetana.anno}-${o.dataTibetana.mese}${o.dataTibetana.meseIntercalare ? 'i' : ''}`,
    sistema: 'tibetano_phugpa', nome: o.ricorrenza.nome, data: o.data, convenzione: convenzionePhugpa(o),
    fonte: FONTE_PHUGPA, fonteSignificato: o.ricorrenza.fonte, descrizione: o.ricorrenza.significato, stato: 'VERIFICATA'
  }));
}

// Le estremità sono giorni civili: nessuna data di una fonte rituale viene trasformata in un istante.
export function eventiCalendario(periodo: { da: Date; a: Date }, calendari: VoceCalendario[] = CALENDARI_KB, fuso = fusoCalendario(), luogo: Luogo = LUOGO_PREDEFINITO): EventoCalendario[] {
  const da = chiaveGiorno(periodo.da), a = chiaveGiorno(periodo.a);
  const inizio = new Date(`${da}T00:00:00Z`), fine = new Date(`${a}T00:00:00Z`);
  const cercaDa = new Date(inizio.getTime() - 2 * 86400000), cercaFino = new Date(fine.getTime() + 2 * 86400000);
  const eventi: EventoCalendario[] = [];
  const astronomico = (id: string, nome: string, istante: Date, descrizione: string, convenzione: string) => {
    const data = dataNelFuso(istante, fuso);
    if (data >= da && data < a) eventi.push({ id: `astronomia:${id}:${istante.toISOString()}`, sistema: 'astronomia', nome, data, istanteUtc: istante.toISOString(), fuso, convenzione, fonte: fonteCalcolo, descrizione, stato: 'VERIFICATA' });
  };
  for (let fase = SearchMoonQuarter(cercaDa); fase.time.date < cercaFino; fase = NextMoonQuarter(fase)) {
    astronomico(`luna:${fase.quarter}`, FASI[fase.quarter], fase.time.date, DESCRIZIONI_FASI[fase.quarter], 'Fase geocentrica astronomica; non è un giorno del calendario Phugpa.');
  }
  for (let punto = puntoSolare(cercaDa); punto.data < cercaFino; punto = puntoSolare(new Date(punto.data.getTime() + 60000))) {
    const nome = NOMI_PUNTO_SOLARE[punto.prossimo];
    astronomico(punto.prossimo, nome[0].toUpperCase() + nome.slice(1), punto.data,
      `Il Sole raggiunge la longitudine eclittica di ${LONGITUDINI[punto.prossimo]}°. È un riferimento del ciclo solare; non determina da solo il clima locale o una pratica.`,
      'Longitudine eclittica geocentrica del Sole; nomi stagionali riferiti all’emisfero nord.');
  }
  // Astrologia occidentale: ingressi tropicali del Sole (slice 09).
  eventi.push(...eventiOccidentali(cercaDa, cercaFino, fuso).filter(e => e.data >= da && e.data < a));
  // Termini solari cinesi (slice 11).
  eventi.push(...eventiTerminiSolari(cercaDa, cercaFino, fuso).filter(e => e.data >= da && e.data < a));
  // Calendario tibetano Phugpa (slice 08).
  eventi.push(...eventiTibetani(da, a));
  for (const calendario of calendari) {
    if (calendario.stato !== 'VERIFICATA') continue;
    for (const voce of calendario.voci ?? []) {
      const data = voce.data ?? voce.da;
      if (!giornoValido(data) || (voce.a !== undefined && (!giornoValido(voce.a) || voce.a < data))) continue;
      const fonte = voce.fonte ?? calendario.fonte;
      if (!fonte?.url?.startsWith('https://')) continue;
      const sistema = voce.tipo === 'ngalso' ? 'tibetano_ngalso' : voce.tipo === 'navaratri' ? 'ricorrenze_indiane' : null;
      if (!sistema || data >= a || (voce.a ?? data) < da) continue;
      eventi.push({ id: `kb:${calendario.id}:${voce.id}`, sistema, nome: voce.nome, data, finoAl: voce.a, fonte,
        convenzione: 'Data civile riportata dalla fonte. Località e regola tradizionale restano quelle della fonte; nessuna conversione da tithi astronomico.',
        descrizione: voce.descrizione ?? 'Ricorrenza riportata dalla fonte verificata. Il significato nella vita quotidiana è ancora da documentare.', stato: 'VERIFICATA' });
    }
  }
  // ── Vedico e ṛtu (slice 10 e 12): blocco separato, vedi calendarioVedico.ts ──
  eventi.push(...eventiVediciEAyurvedici(da, a, luogo));
  // ── fine blocco vedico e ṛtu ──
  return eventi.sort((x, y) => x.data.localeCompare(y.data) || (x.istanteUtc ?? '').localeCompare(y.istanteUtc ?? '') || x.id.localeCompare(y.id));
}
