/// <reference types="node" />
import { DatabaseSync, SQLInputValue } from 'node:sqlite';

// Adattatore asincrono con la stessa forma di expo-sqlite, su un database SQLite reale in memoria.
export function sqliteInMemoria() {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => {
      db.exec(sql);
    },
    runAsync: async (sql: string, params: SQLInputValue[] = []) => {
      db.prepare(sql).run(...params);
    },
    getAllAsync: async <T>(sql: string, params: SQLInputValue[] = []) => db.prepare(sql).all(...params) as T[]
  };
}
