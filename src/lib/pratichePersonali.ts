import * as SQLite from 'expo-sqlite';
import type { Scheda } from './archivio';
import type { DbPreset, Famiglia } from './preset';

export type TipoPratica =
  | 'meditazione' | 'mantra' | 'autoguarigione' | 'yoga_asana' | 'kriya' | 'pranayama'
  | 'yoga_nidra' | 'esercizio_corpo' | 'drenaggio' | 'rituale';

export const NOMI_TIPO: Record<TipoPratica, string> = {
  meditazione: 'Meditazione',
  mantra: 'Mantra',
  autoguarigione: 'Autoguarigione',
  yoga_asana: 'Āsana',
  kriya: 'Kriyā',
  pranayama: 'Prāṇāyāma',
  yoga_nidra: 'Yoga nidrā',
  esercizio_corpo: 'Esercizio del corpo',
  drenaggio: 'Drenaggio',
  rituale: 'Rituale'
};

export interface DatiPraticaPersonale {
  nome: string;
  tipo: TipoPratica;
  durataMin: number;
  istruzioni?: string;
  link?: string;
  famiglia?: Famiglia;
}

export const SCHEMA_PRATICA_PERSONALE = `CREATE TABLE IF NOT EXISTS pratica_personale (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL,
  durata_min INTEGER NOT NULL,
  istruzioni TEXT,
  link TEXT,
  famiglia TEXT,
  creato INTEGER NOT NULL
);`;

interface Riga {
  id: string;
  nome: string;
  tipo: TipoPratica;
  durata_min: number;
  istruzioni: string | null;
  link: string | null;
  famiglia: Famiglia | null;
}

export const linkWeb = (link: string) => /^https?:\/\/\S+$/.test(link);

// Testo per il modulo: dice cosa manca, null se la pratica si può salvare.
export function cosaManca(d: DatiPraticaPersonale): string | null {
  if (d.nome.trim() === '' || !Number.isInteger(d.durataMin) || d.durataMin <= 0) return 'Servono un nome e i minuti, in numero intero.';
  if (d.link !== undefined && !linkWeb(d.link)) return 'Il link va scritto per intero, con http:// o https://.';
  return null;
}

export const praticaValida = (d: DatiPraticaPersonale) => cosaManca(d) === null;

// Le pratiche proprie sono verificate per definizione: le ha scritte l'utente.
function daRiga(r: Riga): Scheda {
  const s: Scheda = {
    id: r.id, nome: r.nome, tipo_voce: 'pratica', tradizione: 'personale', famiglia: r.famiglia ?? 'altro', tipo: r.tipo,
    stato: 'verificato', richiedeIniziazione: false, irata: false, durataMin: r.durata_min, durataMax: r.durata_min,
    fonte: 'Pratica propria'
  };
  if (r.istruzioni !== null) s.istruzioni = r.istruzioni;
  if (r.link !== null) s.link = r.link;
  return s;
}

let contatore = 0;
function nuovoId(): string {
  contatore += 1;
  return `propria-${Date.now().toString(36)}-${contatore.toString(36)}`;
}

export async function creaPraticaPersonaleIn(db: DbPreset, dati: DatiPraticaPersonale): Promise<string> {
  if (!praticaValida(dati)) throw new Error('pratica propria non valida');
  await db.execAsync(SCHEMA_PRATICA_PERSONALE);
  const id = nuovoId();
  await db.runAsync(
    `INSERT INTO pratica_personale (id, nome, tipo, durata_min, istruzioni, link, famiglia, creato)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, dati.nome.trim(), dati.tipo, dati.durataMin, dati.istruzioni?.trim() || null, dati.link ?? null, dati.famiglia ?? null, Date.now()]
  );
  return id;
}

export async function elencaPratichePersonaliIn(db: DbPreset): Promise<Scheda[]> {
  await db.execAsync(SCHEMA_PRATICA_PERSONALE);
  const righe = await db.getAllAsync<Riga>('SELECT * FROM pratica_personale ORDER BY nome', []);
  return righe.map(daRiga);
}

let connessione: Promise<DbPreset> | null = null;

function apri(): Promise<DbPreset> {
  connessione ??= SQLite.openDatabaseAsync('lungta.db');
  return connessione;
}

export async function creaPraticaPersonale(dati: DatiPraticaPersonale): Promise<string> {
  return creaPraticaPersonaleIn(await apri(), dati);
}

export async function elencaPratichePersonali(): Promise<Scheda[]> {
  return elencaPratichePersonaliIn(await apri());
}
