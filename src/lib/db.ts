/**
 * Modulo database: gestione SQLite locale.
 */

import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

export const SCHEMA_CONSIGLIO = `
    CREATE TABLE IF NOT EXISTS consiglio (
      data TEXT PRIMARY KEY,
      testo TEXT NOT NULL,
      pratica_ids TEXT NOT NULL,
      timestamp INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_consiglio_timestamp ON consiglio(timestamp);
  `;

export async function initDB(): Promise<void> {
  if (db) return;

  db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_CONSIGLIO);
  await db.execAsync(SCHEMA_CONSIGLIO_ETICHETTE);
}

export interface ConsiglioCache {
  data: string;
  statoId?: string;
  zonaId?: string;
  testo: string;
  praticaIds: string[];
}

/**
 * Salva il consiglio del giorno in cache.
 */
export async function salvaConsiglio(
  data: string,
  testo: string,
  praticaIds: string[],
  etichette?: EtichetteConsiglio
): Promise<void> {
  if (!db) await initDB();
  if (conEtichette(etichette)) return salvaConsiglioConEtichette(data, testo, praticaIds, etichette);

  await db!.runAsync(
    `INSERT OR REPLACE INTO consiglio (data, testo, pratica_ids, timestamp)
     VALUES (?, ?, ?, ?)`,
    [data, testo, JSON.stringify(praticaIds), Date.now()]
  );
}

/**
 * Recupera il consiglio del giorno dalla cache.
 */
export async function leggiConsiglio(data: string, etichette?: EtichetteConsiglio): Promise<ConsiglioCache | null> {
  if (!db) await initDB();
  if (conEtichette(etichette)) return leggiConsiglioConEtichette(data, etichette);

  const result = await db!.getFirstAsync<{
    testo: string;
    pratica_ids: string;
  }>(
    'SELECT testo, pratica_ids FROM consiglio WHERE data = ?',
    [data]
  );

  if (!result) return null;

  return {
    data,
    testo: result.testo,
    praticaIds: JSON.parse(result.pratica_ids)
  };
}

/**
 * Elimina consigli più vecchi di 30 giorni.
 */
export async function cleanupConsigli(): Promise<void> {
  if (!db) await initDB();

  const trentaGiorniFa = Date.now() - 30 * 24 * 60 * 60 * 1000;
  await db!.runAsync(
    'DELETE FROM consiglio WHERE timestamp < ?',
    [trentaGiorniFa]
  );
}

// Consigli ricalcolati al tocco di un'etichetta di Come mi sento o Dove lo sento.
// Tabella a parte: il consiglio di base del giorno resta in `consiglio`. Senza etichetta la colonna vale ''.
// Come `consiglio`, è una cache del giorno.
export const SCHEMA_CONSIGLIO_ETICHETTE = `
    CREATE TABLE IF NOT EXISTS consiglio_etichette (
      data TEXT NOT NULL,
      stato_id TEXT NOT NULL,
      zona_id TEXT NOT NULL,
      testo TEXT NOT NULL,
      pratica_ids TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      PRIMARY KEY (data, stato_id, zona_id)
    );
  `;

export interface EtichetteConsiglio {
  statoId?: string;
  zonaId?: string;
}

function conEtichette(e?: EtichetteConsiglio): e is EtichetteConsiglio {
  return !!(e?.statoId || e?.zonaId);
}

async function salvaConsiglioConEtichette(data: string, testo: string, praticaIds: string[], e: EtichetteConsiglio): Promise<void> {
  await db!.runAsync(
    `INSERT OR REPLACE INTO consiglio_etichette (data, stato_id, zona_id, testo, pratica_ids, timestamp)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data, e.statoId ?? '', e.zonaId ?? '', testo, JSON.stringify(praticaIds), Date.now()]
  );
}

async function leggiConsiglioConEtichette(data: string, e: EtichetteConsiglio): Promise<ConsiglioCache | null> {
  const result = await db!.getFirstAsync<{ testo: string; pratica_ids: string }>(
    'SELECT testo, pratica_ids FROM consiglio_etichette WHERE data = ? AND stato_id = ? AND zona_id = ?',
    [data, e.statoId ?? '', e.zonaId ?? '']
  );
  if (!result) return null;
  return {
    data,
    ...(e.statoId ? { statoId: e.statoId } : {}),
    ...(e.zonaId ? { zonaId: e.zonaId } : {}),
    testo: result.testo,
    praticaIds: JSON.parse(result.pratica_ids)
  };
}
