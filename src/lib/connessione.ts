import * as SQLite from 'expo-sqlite';

export const SCHEMA_CICLO = `
    CREATE TABLE IF NOT EXISTS inizio_ciclo (data TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS impostazioni (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      valori TEXT NOT NULL
    );
  `;

let aperta: Promise<SQLite.SQLiteDatabase> | null = null;

async function apri(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_CICLO);
  return db;
}

export function connessioneCiclo(): Promise<SQLite.SQLiteDatabase> {
  aperta ??= apri();
  return aperta;
}
