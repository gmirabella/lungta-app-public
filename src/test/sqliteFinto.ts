// expo-sqlite finto per i test: stessa API asincrona, SQLite vero in memoria (node:sqlite).
const { DatabaseSync } = require('node:sqlite');

type Parametri = unknown[] | unknown;

const basi = new Map<string, any>();

function argomenti(parametri: Parametri[]): unknown[] {
  if (parametri.length === 1 && Array.isArray(parametri[0])) return parametri[0];
  return parametri;
}

function connessione(nome: string) {
  if (!basi.has(nome)) basi.set(nome, new DatabaseSync(':memory:'));
  const db = basi.get(nome);
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...p: Parametri[]) => db.prepare(sql).run(...argomenti(p)),
    getFirstAsync: async (sql: string, ...p: Parametri[]) => db.prepare(sql).get(...argomenti(p)) ?? null,
    getAllAsync: async (sql: string, ...p: Parametri[]) => db.prepare(sql).all(...argomenti(p)),
    withTransactionAsync: async (fn: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
  };
}

export const openDatabaseAsync = async (nome: string) => connessione(nome);

export function svuota() {
  for (const db of basi.values()) {
    const tabelle = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    for (const { name } of tabelle) db.exec(`DELETE FROM "${name}"`);
  }
}
