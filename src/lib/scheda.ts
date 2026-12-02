import { famigliaDi, famiglie, Scheda } from './archivio';
import { TRADIZIONI } from './impostazioni';
import { linkWeb, NOMI_TIPO, TipoPratica } from './pratichePersonali';
import type { DatiPreset, Preset } from './preset';
import { idYoutube } from './youtube';

// Come la scheda si legge: titoli umani al posto dei nomi di campo, solo ciò che la voce contiene.
export interface Sezione { titolo: string; stile: 'testo' | 'passi' | 'mantra'; righe: string[]; note?: string[] }

const DA_FORNIRE = 'CONTENUTO_DA_FORNIRE';

function testo(v: unknown): string {
  if (typeof v === 'number') return String(v);
  return typeof v === 'string' && v !== DA_FORNIRE ? v.trim() : '';
}

const testi = (v: unknown): string[] => (Array.isArray(v) ? v : [v]).map(testo).filter(Boolean);

const QUANDO_EVITARE: Record<string, string> = {
  mestruazione: 'durante la mestruazione',
  gravidanza: 'in gravidanza',
  allattamento: 'durante l’allattamento',
  postparto: 'nel postparto',
  stomaco_pieno: 'a stomaco pieno',
  sera: 'di sera'
};

// Campi descrittivi minori, con l'etichetta che li introduce.
const DALLA_TRADIZIONE = [
  ['significato_del_nome', 'Significato del nome'], ['periodo_dell_anno', 'Periodo dell\'anno'], ['quando', 'Quando'],
  ['iconografia', 'Iconografia'], ['note', 'Note']
] as const;

function mantra(v: Scheda): Sezione | null {
  const m = v.mantra;
  const oggetto = m !== null && typeof m === 'object' ? m as Record<string, unknown> : null;
  const righe = [...testi(oggetto ? oggetto.testo : m), ...testi(oggetto?.mantri_ngalso)];
  if (righe.length === 0) return null;
  return conNote({ titolo: 'Il mantra', stile: 'mantra', righe }, [
    ['Pronuncia', oggetto?.pronuncia ?? v.pronuncia], ['Traduzione', oggetto?.traduzione], ['Significato', v.significato],
    ['Variante per il guru', oggetto?.variante_per_il_guru]
  ].flatMap(([etichetta, x]) => testo(x) ? [`${etichetta}: ${testo(x)}`] : []));
}

const conNote = (s: Sezione, note: string[]): Sezione => note.length ? { ...s, note } : s;

// Testo e dettaglio di una fonte, stringa o oggetto; vuoto se la fonte è ancora da fornire.
function testoFonte(f: unknown): string {
  const o = f !== null && typeof f === 'object' ? f as Record<string, unknown> : { testo: f };
  return testo(o.testo) ? [testo(o.testo), testo(o.dettaglio)].filter(Boolean).join(' · ') : '';
}

export interface PassoScheda { nome: string; nota: string }

export function passiScheda(v: Scheda): PassoScheda[] {
  if (!Array.isArray(v.passi)) return [];
  return v.passi.flatMap(p => {
    const nome = testo((p as Record<string, unknown>)?.nome);
    const nota = testo((p as Record<string, unknown>)?.nota);
    return nome ? [{ nome, nota }] : [];
  });
}

function rivolta(v: Scheda): string[] {
  const attivita = testi(v.attivita);
  return [...testi(v.qualita), ...testi(v.qualitaConferite), ...testi(v.qualita_conferite), ...testi(v.scopo_secondo_il_testo),
    ...(attivita.length ? [`Attività: ${attivita.join(', ')}`] : [])];
}

function daEvitare(v: Scheda): string[] {
  if (v.daEvitareIn === DA_FORNIRE) return ['Le precauzioni non sono ancora disponibili.'];
  return testi(v.daEvitareIn).map(x => QUANDO_EVITARE[x] ?? x);
}

export function sezioniScheda(v: Scheda): Sezione[] {
  const sezioni: (Sezione | null)[] = [
    { titolo: v.tipo_voce === 'riferimento' ? 'Il riferimento' : 'La pratica', stile: 'testo', righe: [...testi(v.descrizione), ...testi(v.testo)] },
    { titolo: 'Come si pratica', stile: 'testo', righe: testi(v.istruzioni) },
    { titolo: 'I passi', stile: 'passi', righe: passiScheda(v).map(p => p.nota ? `${p.nome} · ${p.nota}` : p.nome) },
    mantra(v),
    { titolo: 'A cosa è rivolta', stile: 'testo', righe: rivolta(v) },
    { titolo: 'Dalla tradizione', stile: 'testo', righe: DALLA_TRADIZIONE.flatMap(([k, etichetta]) => testo(v[k]) ? [`${etichetta}: ${testo(v[k])}`] : []) },
    conNote({ titolo: 'Quando è meglio evitarla', stile: 'testo', righe: daEvitare(v) }, testoFonte(v.fonte_sicurezza) ? [`Fonte delle precauzioni: ${testoFonte(v.fonte_sicurezza)}`] : [])
  ];
  return sezioni.filter((s): s is Sezione => s !== null && s.righe.length > 0);
}

const minutiValidi = (x: unknown) => typeof x === 'number' && x > 0 ? x : null;

export function testataScheda(v: Scheda) {
  const famiglia = famigliaDi(v);
  const min = minutiValidi(v.durataMin);
  const max = minutiValidi(v.durataMax);
  const tradizione = v.tradizione === 'personale' && v.fonte === 'Pratica propria'
    ? ['Pratica propria', NOMI_TIPO[v.tipo as TipoPratica]].filter(Boolean).join(' · ')
    : TRADIZIONI.find(t => t.id === v.tradizione)?.nome ?? (testo(v.tradizione) || null);
  return {
    tradizione,
    altriNomi: testi(v.nomiAlternativi).join(' · ') || null,
    famiglia,
    nomeFamiglia: famiglie.find(([id]) => id === famiglia)?.[1] ?? null,
    durata: min === null ? null : max !== null && max > min ? `${min}–${max} minuti` : `${min} minuti`,
    minuti: min,
    avvisi: v.richiedeTrasmissione === true ? ['Questa pratica richiede una trasmissione.']
      : v.richiedeTrasmissione === DA_FORNIRE ? ['Non è ancora indicato se questa pratica richiede una trasmissione.'] : []
  };
}

export function fonteScheda(v: Scheda): { testo: string; url: string | null } {
  const f = v.fonte !== null && typeof v.fonte === 'object' ? v.fonte as Record<string, unknown> : { testo: v.fonte };
  const url = testo(f.url);
  return {
    testo: testoFonte(v.fonte) || 'Fonte non ancora disponibile.',
    url: linkWeb(url) ? url : null
  };
}

// La durata viene da presetDaScheda (la minima della scheda); il timer parte solo da Inizio, in Pratica.
export function avvioScheda(v: Scheda): { azione: string; spiegazione: string } {
  const minuti = testataScheda(v).minuti;
  return minuti === null
    ? { azione: 'Timer della pratica', spiegazione: 'Si apre il timer con questa pratica. La durata si sceglie lì, e il tempo parte da Inizio.' }
    : { azione: `Timer di ${minuti} minuti`, spiegazione: `Si apre il timer con questa pratica e ${minuti} minuti già impostati. Il tempo parte da Inizio, e la durata resta modificabile.` };
}

// Avviare più volte la stessa scheda non moltiplica i preset. Si riusa solo un preset di solo timer,
// con campana, nome e link proposti dalla scheda: mai uno con audio, video o diretta (es. "Autoguarigione II · corto").
const soloTimer = (p: Preset) => p.mediaId === undefined && (p.modalita ?? 'timer') === 'timer';

export function presetGiaSalvato(dati: DatiPreset, esistenti: Preset[]): Preset | undefined {
  return esistenti.find(p => soloTimer(p) && p.campana && p.nome === dati.nome && p.praticaId === dati.praticaId && p.durataSec === dati.durataSec && p.link === dati.link);
}

// Una scheda apre il timer se è una pratica, o se è un riferimento a un video YouTube: il video sta sotto il timer.
export function avviabile(v: Scheda): boolean {
  if (v.tipo_voce !== 'riferimento') return true;
  return typeof v.link === 'string' && idYoutube(v.link) !== null;
}
