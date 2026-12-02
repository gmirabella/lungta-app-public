import { candidate, Contesto, filtra, punteggio, Voce } from './candidate';
import type { Semina } from './checkIn';
import { chiaveGiorno } from './data';
import type { FaseCiclo } from './fase';
import type { RichiestaConsiglio } from './worker';

const SEGNAPOSTO = 'CONTENUTO_DA_FORNIRE';

// Forma delle voci di src/kb/kb.json con i campi che servono al consiglio oltre a filtro e punteggio.
export type VoceKb = Voce & { nomiAlternativi?: unknown; durataMin?: unknown; durataMax?: unknown; fonte?: unknown; ambitiConsiglio?: unknown };

export interface Etichetta {
  id: string;
  nome: string;
}

export interface SceltaEtichette {
  stato?: Etichetta;
  zona?: Etichetta;
}

export interface DatiDelGiorno {
  adesso: Date;
  luna: { fase: 'crescente' | 'calante'; giornoLunare: number };
  giornoSpeciale: string | null;
  navaratri: boolean;
  puntoSolare: { prossimo: string; traGiorni: number } | null;
  faseCiclo: FaseCiclo | null;
  qualitaCiclo: string | null;
  tradizioniAttive: string[];
  cercandoAttivamente: boolean;
  // Sessioni e allenamenti degli ultimi 7 giorni.
  sessioni: { praticaId?: string; tipo: string; durataEffettivaSec: number }[];
  allenamenti: Record<string, number>;
  allenamentiRecenti: number;
  // L'ultima semina salvata: resta valida anche se la successiva viene saltata.
  semina: Semina | null;
  // Gli squilibri dell'ultimo check-in del giorno 8: valgono fino al successivo.
  squilibri: string[];
  // Tema del corso di yoga scritto dall'utente in Impostazioni.
  temaCorsoYoga?: string;
}

const testoValido = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x !== SEGNAPOSTO;

// Le etichette di Come mi sento e Dove lo sento vengono solo dalla knowledge base, e solo se approvate.
export function etichetteApprovate(voci: VoceKb[]): { stati: Etichetta[]; zone: Etichetta[] } {
  const di = (tipo: string) =>
    voci.filter(v => v.tipo_voce === tipo && v.stato === 'verificato' && testoValido(v.nome)).map(v => ({ id: v.id, nome: v.nome }));
  return { stati: di('etichetta_stato').filter(e => !['stato-dubbio', 'stato-orgoglio'].includes(e.id)), zone: di('etichetta_zona') };
}

function oraDellaRichiesta(d: Date): RichiestaConsiglio['oggi']['ora'] {
  const ora = d.getHours();
  if (ora < 12) return 'mattina';
  if (ora < 18) return 'pomeriggio';
  return 'sera';
}

// Le ore di MomentoPropizio e della controindicazione "sera": dalle 18 vale la sera.
function oraDelContesto(d: Date): Contesto['ora'] {
  const ora = d.getHours();
  if (ora < 5) return 'notte';
  if (ora < 7) return 'alba';
  if (ora < 18) return 'mattina';
  if (ora < 22) return 'sera';
  return 'notte';
}

// Nel calendario tibetano il 15 è la luna piena e il 30 la luna nuova.
function faseLunare({ fase, giornoLunare }: DatiDelGiorno['luna']): Contesto['faseLunare'] {
  if (giornoLunare === 15) return 'piena';
  if (giornoLunare === 30) return 'nuova';
  return fase;
}

// Equilibrio della settimana: contano solo le sessioni legate a una pratica della knowledge base.
function equilibrio(dati: DatiDelGiorno, voci: VoceKb[]) {
  const perId = new Map(voci.map(v => [v.id, v]));
  const minutiPerFocus = { corpo: 0, mente: 0 };
  const minutiPerTradizione: Record<string, number> = {};
  for (const s of dati.sessioni) {
    const v = s.praticaId ? perId.get(s.praticaId) : undefined;
    if (!v) continue;
    const minuti = s.durataEffettivaSec / 60;
    for (const f of (Array.isArray(v.focus) ? v.focus : []) as unknown[]) if (f === 'corpo' || f === 'mente') minutiPerFocus[f] += minuti;
    minutiPerTradizione[v.tradizione] = (minutiPerTradizione[v.tradizione] ?? 0) + minuti;
  }
  return { minutiPerFocus, minutiPerTradizione };
}

function minutiPerTipo(sessioni: DatiDelGiorno['sessioni']): Record<string, number> {
  const secondi: Record<string, number> = {};
  for (const s of sessioni) secondi[s.tipo] = (secondi[s.tipo] ?? 0) + s.durataEffettivaSec;
  return Object.fromEntries(Object.entries(secondi).map(([tipo, sec]) => [tipo, Math.round(sec / 60)]));
}

function contesto(voci: VoceKb[], dati: DatiDelGiorno, scelta: SceltaEtichette): Contesto {
  return {
    giornoLunare: dati.luna.giornoLunare,
    faseLunare: faseLunare(dati.luna),
    faseCiclo: dati.faseCiclo,
    ora: oraDelContesto(dati.adesso),
    cercandoAttivamente: dati.cercandoAttivamente,
    // Allattamento, postparto e stomaco pieno non hanno ancora un'impostazione.
    allattamento: false,
    postparto: false,
    stomacoPieno: false,
    navaratri: dati.navaratri,
    puntoSolare: dati.puntoSolare?.traGiorni === 0 ? dati.puntoSolare.prossimo : null,
    tradizioniAttive: dati.tradizioniAttive,
    // Iniziazioni e trasmissioni restano vuote: le pratiche che le richiedono non passano il filtro.
    trasmissioni: [],
    iniziazioni: [],
    stato: scelta.stato?.id ?? null,
    zona: scelta.zona?.id ?? null,
    tema: dati.semina?.tema ?? null,
    squilibri: dati.squilibri,
    ...equilibrio(dati, voci),
    allenamentiRecenti: dati.allenamentiRecenti
  };
}

function fonte(f: unknown): string {
  if (typeof f !== 'object' || f === null) return '';
  const { testo, dettaglio } = f as { testo?: unknown; dettaglio?: unknown };
  if (!testoValido(testo)) return '';
  return testoValido(dettaglio) ? `${testo}, ${dettaglio}` : testo;
}

const durata = (x: unknown) => (typeof x === 'number' ? x : undefined);

function candidato(v: VoceKb, c: Contesto): RichiestaConsiglio['candidati'][number] {
  const durataMin = durata(v.durataMin);
  const durataMax = durata(v.durataMax);
  return {
    id: v.id,
    nome: v.nome,
    tradizione: v.tradizione,
    tipo: v.tipo,
    ...(durataMin === undefined ? {} : { durataMin }),
    ...(durataMax === undefined ? {} : { durataMax }),
    punteggio: punteggio(v, c),
    fonte: fonte(v.fonte)
  };
}

// Della semina partono tema, testo e piano; il mese passato resta sul telefono.
function seminaDellaRichiesta(s: Semina | null): { semina?: NonNullable<RichiestaConsiglio['periodo']['semina']> } {
  const semina = Object.fromEntries(
    (['tema', 'testo', 'piano'] as const).filter(k => testoValido(s?.[k])).map(k => [k, s![k]])
  );
  return Object.keys(semina).length > 0 ? { semina } : {};
}

const temaDelCorso = (tema?: string) => (testoValido(tema) ? { temaCorsoYoga: tema.trim() } : {});

// La richiesta per il Worker: solo la qualità del ciclo, mai la fase; nessun nome né nota.
export function preparaRichiesta(voci: VoceKb[], dati: DatiDelGiorno, scelta: SceltaEtichette): RichiestaConsiglio | null {
  const c = contesto(voci, dati, scelta);
  const scelte = candidate(voci, c) as VoceKb[];
  if (scelte.length === 0) return null;
  const richiesta = {
    ...(scelta.stato ? { stato: scelta.stato.nome } : {}),
    ...(scelta.zona ? { zona: scelta.zona.nome } : {})
  };
  return {
    tipo: 'giornaliero',
    oggi: oggiDellaRichiesta(dati),
    ...(Object.keys(richiesta).length > 0 ? { richiesta } : {}),
    periodo: periodoDellaRichiesta(dati),
    candidati: scelte.map(v => candidato(v, c))
  };
}

// Gli ambiti sono editoriali: tradizione e focus non implicano una pratica spirituale.
export function candidatePerSintonia(voci: VoceKb[], dati: DatiDelGiorno, scelte: { stati: Etichetta[]; zone: Etichetta[] }) {
  const base = contesto(voci, dati, {});
  const ordinate = (filtra(voci, base) as VoceKb[]).map(v => ({ v, c: { ...candidato(v, base), punteggio:
    punteggio(v, base) + scelte.stati.reduce((s, e) => s + punteggio(v, { ...base, stato: e.id }) - punteggio(v, base), 0)
    + scelte.zone.reduce((s, e) => s + punteggio(v, { ...base, zona: e.id }) - punteggio(v, base), 0)
  } })).sort((a, b) => b.c.punteggio - a.c.punteggio || a.v.id.localeCompare(b.v.id));
  const per = (ambito: string) => ordinate.filter(({ v }) => Array.isArray(v.ambitiConsiglio) && v.ambitiConsiglio.includes(ambito)).slice(0, 10).map(({ c }) => c);
  return { corpo: per('corpo'), mente: per('mente'), spirituale: per('spirituale') };
}

// Gli ID ammessi oggi dal filtro deterministico per ambito, senza punteggio né limite di dieci:
// una proposta già confermata resta valida finché la pratica passa il filtro.
export function ammessePerSintonia(voci: VoceKb[], dati: DatiDelGiorno): Record<'corpo' | 'mente' | 'spirituale', Set<string>> {
  const ammesse = filtra(voci, contesto(voci, dati, {})) as VoceKb[];
  const per = (ambito: string) => new Set(ammesse.filter(v => Array.isArray(v.ambitiConsiglio) && v.ambitiConsiglio.includes(ambito)).map(v => v.id));
  return { corpo: per('corpo'), mente: per('mente'), spirituale: per('spirituale') };
}

export interface Segmento {
  testo: string;
  praticaId?: string;
}

const letterale = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Lettera, cifra o segno diacritico: un nome attaccato a uno di questi è parte di una parola più lunga.
const inParola = (c: string | undefined) => !!c && (c.toLowerCase() !== c.toUpperCase() || /[0-9̀-ͯ]/.test(c));

// Divide il testo del consiglio in parti: i nomi delle pratiche citate diventano link alla loro scheda.
// I nomi si leggono dalla knowledge base, così funziona anche per un consiglio salvato.
export function segmentiConsiglio(testo: string, praticaIds: string[], voci: VoceKb[]): Segmento[] {
  const nomi: { nome: string; id: string }[] = [];
  for (const v of voci) {
    if (!praticaIds.includes(v.id)) continue;
    const alternativi = Array.isArray(v.nomiAlternativi) ? v.nomiAlternativi : [];
    for (const n of [v.nome, ...alternativi]) if (testoValido(n)) nomi.push({ nome: n.normalize('NFC'), id: v.id });
  }
  const normale = testo.normalize('NFC');
  if (nomi.length === 0) return [{ testo: normale }];
  nomi.sort((a, b) => b.nome.length - a.nome.length);
  const cerca = new RegExp(nomi.map(n => letterale(n.nome)).join('|'), 'giu');
  const segmenti: Segmento[] = [];
  let da = 0;
  for (const trovato of normale.matchAll(cerca)) {
    const i = trovato.index ?? 0;
    const fine = i + trovato[0].length;
    if (inParola(normale[i - 1]) || inParola(normale[fine])) continue;
    if (i > da) segmenti.push({ testo: normale.slice(da, i) });
    const id = nomi.find(n => n.nome.toLocaleLowerCase('it') === trovato[0].toLocaleLowerCase('it'))?.id;
    segmenti.push(id ? { testo: trovato[0], praticaId: id } : { testo: trovato[0] });
    da = fine;
  }
  if (da < normale.length) segmenti.push({ testo: normale.slice(da) });
  return segmenti;
}

// Il giorno e il periodo come li riceve il Worker, per le richieste senza candidate (sguardo della luna piena).
export function oggiDellaRichiesta(dati: DatiDelGiorno): RichiestaConsiglio['oggi'] {
  return {
    data: chiaveGiorno(dati.adesso),
    ora: oraDellaRichiesta(dati.adesso),
    luna: dati.luna,
    giornoSpeciale: dati.giornoSpeciale,
    puntoSolare: dati.puntoSolare,
    qualitaCiclo: dati.qualitaCiclo,
    navaratri: dati.navaratri
  };
}

export function periodoDellaRichiesta(dati: DatiDelGiorno): RichiestaConsiglio['periodo'] {
  return {
    ...seminaDellaRichiesta(dati.semina),
    ...temaDelCorso(dati.temaCorsoYoga),
    squilibri: dati.squilibri,
    minutiPerTipo: minutiPerTipo(dati.sessioni),
    allenamenti: dati.allenamenti
  };
}
