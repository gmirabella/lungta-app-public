import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import kbJson from '../kb/kb.json';
import { SCHEMA_VOCE } from './schemaVoce';

interface VoceCompilata {
  tipo_voce: string;
  id: string;
  stato: string;
  tradizione?: unknown;
  famiglia?: unknown;
}

export interface KnowledgeCompilata {
  versione: string;
  voci: object[];
}

export const KNOWLEDGE: KnowledgeCompilata = kbJson;

export async function inizializzaKnowledge(): Promise<void> {
  await caricaKnowledge(await SQLite.openDatabaseAsync('lungta.db'), KNOWLEDGE);
}

const testoONull =(v: unknown) => (typeof v === 'string' ? v : null);

export async function caricaKnowledge(db: SQLiteDatabase, kb: KnowledgeCompilata): Promise<boolean> {
  await db.execAsync(SCHEMA_VOCE);
  const attuale = await db.getFirstAsync<{ versione: string }>('SELECT versione FROM kb_versione WHERE id = 1');
  if (attuale?.versione === kb.versione) return false;

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM voce');
    for (const v of kb.voci as VoceCompilata[]) {
      await db.runAsync(
        'INSERT INTO voce (id, tipo, tradizione, famiglia, stato, json) VALUES (?, ?, ?, ?, ?, ?)',
        [v.id, v.tipo_voce, testoONull(v.tradizione), testoONull(v.famiglia), v.stato, JSON.stringify(v)]
      );
    }
    await db.runAsync('INSERT OR REPLACE INTO kb_versione (id, versione) VALUES (1, ?)', [kb.versione]);
  });
  return true;
}
