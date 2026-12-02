import type { SQLiteDatabase } from 'expo-sqlite';

type Parametri = (string | number | null)[];

// Database SQLite reale in memoria con il sottoinsieme dell'API asincrona di expo-sqlite usato dall'app.
export function sqliteInMemoria(): SQLiteDatabase {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:');
  const appiattisci = (p: unknown[]): Parametri => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p) as Parametri;
  const api = {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...p: unknown[]) => db.prepare(sql).run(...appiattisci(p)),
    getFirstAsync: async (sql: string, ...p: unknown[]) => db.prepare(sql).get(...appiattisci(p)) ?? null,
    getAllAsync: async (sql: string, ...p: unknown[]) => db.prepare(sql).all(...appiattisci(p)),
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
  return api as unknown as SQLiteDatabase;
}
