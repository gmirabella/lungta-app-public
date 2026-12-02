import * as SQLite from 'expo-sqlite';

export type TipoAllenamento = 'muay_thai' | 'sparring' | 'yoga_studio';

// Pratiche fuori dall'app, senza timer né minuti: un segno per giorno.
export const ALLENAMENTI: { tipo: TipoAllenamento; nome: string }[] = [
  { tipo: 'muay_thai', nome: 'Muay Thai' },
  { tipo: 'sparring', nome: 'Sparring' },
  { tipo: 'yoga_studio', nome: 'Yoga in studio' }
];

export interface DbAllenamenti {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: (string | number)[]): Promise<T[]>;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS allenamento (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  tipo TEXT NOT NULL,
  UNIQUE (data, tipo)
);`;

export async function alternaIn(db: DbAllenamenti, tipo: TipoAllenamento, data: string): Promise<boolean> {
  await db.execAsync(SCHEMA);
  const esistente = await db.getAllAsync('SELECT id FROM allenamento WHERE data = ? AND tipo = ?', [data, tipo]);
  if (esistente.length > 0) {
    await db.runAsync('DELETE FROM allenamento WHERE data = ? AND tipo = ?', [data, tipo]);
    return false;
  }
  await db.runAsync('INSERT INTO allenamento (data, tipo) VALUES (?, ?)', [data, tipo]);
  return true;
}

export async function leggiIn(db: DbAllenamenti, data: string): Promise<TipoAllenamento[]> {
  await db.execAsync(SCHEMA);
  const righe = await db.getAllAsync<{ tipo: TipoAllenamento }>('SELECT tipo FROM allenamento WHERE data = ? ORDER BY tipo', [data]);
  return righe.map(r => r.tipo);
}

export async function aggiungiIn(db: DbAllenamenti, tipo: TipoAllenamento, data: string): Promise<void> {
  await db.execAsync(SCHEMA);
  await db.runAsync('INSERT OR IGNORE INTO allenamento (data, tipo) VALUES (?, ?)', [data, tipo]);
}

export async function traIn(db: DbAllenamenti, da: string, a: string): Promise<{ data: string; tipo: TipoAllenamento }[]> {
  await db.execAsync(SCHEMA);
  return db.getAllAsync('SELECT data, tipo FROM allenamento WHERE data >= ? AND data < ? ORDER BY data, tipo', [da, a]);
}

let connessione: Promise<DbAllenamenti> | null = null;

function apri(): Promise<DbAllenamenti> {
  connessione ??= SQLite.openDatabaseAsync('lungta.db');
  return connessione;
}

export async function alternaAllenamento(tipo: TipoAllenamento, data: string): Promise<boolean> {
  return alternaIn(await apri(), tipo, data);
}

export async function allenamentiDelGiorno(data: string): Promise<TipoAllenamento[]> {
  return leggiIn(await apri(), data);
}

export async function aggiungiAllenamento(tipo: TipoAllenamento, data: string): Promise<void> {
  return aggiungiIn(await apri(), tipo, data);
}

export async function allenamentiTra(da: string, a: string): Promise<{ data: string; tipo: TipoAllenamento }[]> {
  return traIn(await apri(), da, a);
}

export { SCHEMA as SCHEMA_ALLENAMENTO };
