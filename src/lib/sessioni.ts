import * as SQLite from 'expo-sqlite';
import { daSalvare, effettivoSec, StatoTimer } from './timer';
import { etichetteApprovate, type Etichetta } from './consiglio';
import { VOCI_KB } from './consiglioDelGiorno';
import { chiaveGiorno } from './data';
import { SCHEMA_CHECK_IN } from './checkIn';
import { SCHEMA_SINTONIA } from './sintonia';

export type StatoPost = 'agitata' | 'neutra' | 'calma';

export const SCHEMA_SESSIONE = `CREATE TABLE IF NOT EXISTS sessione (
  id TEXT PRIMARY KEY,
  preset_id TEXT,
  pratica_id TEXT,
  nome TEXT,
  tipo TEXT NOT NULL,
  inizio TEXT NOT NULL,
  fine TEXT NOT NULL,
  pause TEXT NOT NULL,
  durata_effettiva_sec INTEGER NOT NULL,
  nota TEXT,
  stato_post TEXT,
  emozioni_prima TEXT,
  emozioni_dopo TEXT
);`;

// Database nati prima di nome e pratica_id: si aggiungono le colonne mancanti, una volta sola.
const COLONNE_AGGIUNTE = ['pratica_id', 'nome', 'emozioni_prima', 'emozioni_dopo'] as const;

type Db = Pick<SQLite.SQLiteDatabase, 'execAsync' | 'getAllAsync'>;

export async function migraSessione(db: Db): Promise<void> {
  await db.execAsync(SCHEMA_SESSIONE);
  const presenti = new Set((await db.getAllAsync<{ name: string }>('PRAGMA table_info(sessione)')).map(c => c.name));
  for (const c of COLONNE_AGGIUNTE) if (!presenti.has(c)) await db.execAsync(`ALTER TABLE sessione ADD COLUMN ${c} TEXT`);
}

let connessione: Promise<SQLite.SQLiteDatabase> | null = null;

function apri(): Promise<SQLite.SQLiteDatabase> {
  connessione ??= (async () => {
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await migraSessione(db);
    return db;
  })();
  return connessione;
}

const iso = (ms: number) => new Date(ms).toISOString();

export async function salvaSessione(
  t: StatoTimer,
  info: InfoSessione
): Promise<string | null> {
  if (!daSalvare(t) || t.fine === undefined) return null;
  const pause = t.pause.map(p => ({ da: iso(p.da), a: iso(p.a ?? t.fine!) }));
  return inserisci(info, t.inizio, t.fine, pause, effettivoSec(t, t.fine));
}

export interface InfoSessione {
  tipo: string;
  presetId?: string;
  praticaId?: string;
  nome?: string;
  emozioniPrima?: Etichetta[];
}

async function inserisci(info: InfoSessione, inizio: number, fine: number, pause: { da: string; a: string }[], durataSec: number) {
  const id = `${inizio.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const db = await apri();
  const valori = [id, info.presetId ?? null, info.praticaId ?? null, info.tipo, iso(inizio), iso(fine), JSON.stringify(pause), durataSec];
  // Senza nome la query resta quella di sempre.
  if (info.emozioniPrima !== undefined) {
    await db.runAsync(
      `INSERT INTO sessione (id, preset_id, pratica_id, tipo, inizio, fine, pause, durata_effettiva_sec, nome, emozioni_prima)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...valori, info.nome ?? null, JSON.stringify(info.emozioniPrima.map(({ id, nome }) => ({ id, nome })))]
    );
  } else if (info.nome === undefined) {
    await db.runAsync(
      `INSERT INTO sessione (id, preset_id, pratica_id, tipo, inizio, fine, pause, durata_effettiva_sec)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      valori
    );
  } else {
    await db.runAsync(
      `INSERT INTO sessione (id, preset_id, pratica_id, tipo, inizio, fine, pause, durata_effettiva_sec, nome)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [...valori, info.nome]
    );
  }
  return id;
}

export async function sessioniTra(
  da: Date,
  a: Date,
  includiEmozioni = false
): Promise<{ tipo: string; inizio: string; durataEffettivaSec: number; praticaId?: string; nome?: string; emozioniPrima?: Etichetta[] | null; emozioniDopo?: Etichetta[] | null }[]> {
  const db = await apri();
  const righe = await db.getAllAsync<{ tipo: string; inizio: string; durata_effettiva_sec: number; pratica_id: string | null; nome: string | null; emozioni_prima?: string | null; emozioni_dopo?: string | null }>(
    `SELECT tipo, inizio, durata_effettiva_sec, pratica_id, nome${includiEmozioni ? ', emozioni_prima, emozioni_dopo' : ''} FROM sessione WHERE inizio >= ? AND inizio < ? ORDER BY inizio`,
    [da.toISOString(), a.toISOString()]
  );
  return righe.map(r => ({
    tipo: r.tipo,
    inizio: r.inizio,
    durataEffettivaSec: r.durata_effettiva_sec,
    ...(r.pratica_id ? { praticaId: r.pratica_id } : {}),
    ...(r.nome ? { nome: r.nome } : {}),
    ...(includiEmozioni ? { emozioniPrima: leggiEmozioni(r.emozioni_prima), emozioniDopo: leggiEmozioni(r.emozioni_dopo) } : {})
  }));
}

export async function annotaSessione(id: string, dati: { nota?: string; statoPost?: StatoPost }): Promise<void> {
  const db = await apri();
  await db.runAsync('UPDATE sessione SET nota = ?, stato_post = ? WHERE id = ?', [dati.nota ?? null, dati.statoPost ?? null, id]);
}

function leggiEmozioni(valore: unknown): Etichetta[] | null {
  if (typeof valore !== 'string') return null;
  try {
    const dati: unknown = JSON.parse(valore);
    if (!Array.isArray(dati)) return null;
    const validi = dati.every(voce => voce && typeof voce === 'object' && typeof voce.id === 'string' && typeof voce.nome === 'string');
    return validi ? dati.map(({ id, nome }) => ({ id, nome })) : null;
  } catch { return null; }
}

export async function emozioniSessione(id: string): Promise<{ prima: Etichetta[] | null; dopo: Etichetta[] | null }> {
  const riga = await (await apri()).getFirstAsync<{ emozioni_prima: string | null; emozioni_dopo: string | null }>(
    'SELECT emozioni_prima, emozioni_dopo FROM sessione WHERE id = ?', [id]
  );
  return { prima: leggiEmozioni(riga?.emozioni_prima), dopo: leggiEmozioni(riga?.emozioni_dopo) };
}

export async function registraEmozioniFinali(id: string, stati: Etichetta[], adesso: Date = new Date()): Promise<void> {
  const db = await apri();
  const sessione = await db.getFirstAsync<{ durata_effettiva_sec: number }>('SELECT durata_effettiva_sec FROM sessione WHERE id = ?', [id]);
  if (!sessione || sessione.durata_effettiva_sec < 120) throw new Error('Sessione non disponibile');
  const finali = etichetteApprovate(VOCI_KB).stati.filter(e => stati.some(s => s.id === e.id)).sort((a, b) => a.id.localeCompare(b.id));
  const giorno = chiaveGiorno(adesso);
  await db.execAsync(SCHEMA_CHECK_IN + SCHEMA_SINTONIA);
  await db.withTransactionAsync(async () => {
    const osservazione = await db.getFirstAsync<{ valori: string }>("SELECT valori FROM check_in WHERE tipo = 'sintonia_osservata' AND giorno_lunare_data = ?", [giorno]);
    const precedente = osservazione ? osservazione.valori : (await db.getFirstAsync<{ selezioni: string }>('SELECT selezioni FROM sintonia WHERE data = ?', [giorno]))?.selezioni;
    let zone: Etichetta[] = [];
    try { const selezioni = JSON.parse(precedente ?? '{}') as { zone?: unknown }; zone = leggiEmozioni(JSON.stringify(selezioni.zone)) ?? []; } catch {}
    await db.runAsync('UPDATE sessione SET emozioni_dopo = ? WHERE id = ?', [JSON.stringify(finali), id]);
    await db.runAsync(
      `INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, 'sintonia_osservata', ?, ?)
       ON CONFLICT(tipo, giorno_lunare_data) DO UPDATE SET valori = excluded.valori`,
      [`sintonia-osservata-${giorno}`, giorno, JSON.stringify({ stati: finali, zone, revisione: `${id}:${adesso.getTime()}` })]
    );
  });
}
