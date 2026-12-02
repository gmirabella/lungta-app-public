import * as SQLite from 'expo-sqlite';
import { SCHEMA_ALLENAMENTO } from '../allenamenti';
import { SCHEMA_CHECK_IN } from '../checkIn';
import { SCHEMA_CICLO } from '../connessione';
import { SCHEMA_CONSIGLIO } from '../db';
import { SCHEMA_PRATICA_PERSONALE } from '../pratichePersonali';
import { SCHEMA_PRESET } from '../preset';
import { dimenticaConfermeInCorso, SCHEMA_SINTONIA } from '../sintonia';
import { SCHEMA_LETTURA } from '../letturaGiorno';
import { SCHEMA_CALENDARIO } from '../calendarioUnificato';
import { SCHEMA_LUOGO } from '../luogo';
import { migraSessione } from '../sessioni';
import { ErroreBackup } from './cifra';

// Tutti i dati personali. La knowledge base non ci sta: arriva con l'app.
const TABELLE = ['sessione', 'preset', 'allenamento', 'inizio_ciclo', 'impostazioni', 'consiglio', 'pratica_personale', 'check_in', 'sintonia', 'sintonia_risposte', 'lettura_oggi', 'preferenze_calendario', 'luogo'] as const;
type Tabella = (typeof TABELLE)[number];
// Tabelle nate dopo il primo formato di backup: un file più vecchio può non averle.
const AGGIUNTE_DOPO: readonly Tabella[] = ['pratica_personale', 'check_in', 'sintonia', 'sintonia_risposte', 'lettura_oggi', 'preferenze_calendario', 'luogo'];

type Valore = string | number | null;
export type Riga = Record<string, Valore>;

export interface Istantanea {
  tabelle: Record<Tabella, Riga[]>;
}

const SCHEMI = [SCHEMA_PRESET, SCHEMA_ALLENAMENTO, SCHEMA_CICLO, SCHEMA_CONSIGLIO, SCHEMA_PRATICA_PERSONALE, SCHEMA_CHECK_IN, SCHEMA_SINTONIA, SCHEMA_LETTURA, SCHEMA_CALENDARIO, SCHEMA_LUOGO];

async function apri() {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  for (const schema of SCHEMI) await db.execAsync(schema);
  // Su un database vecchio la sessione riceve prima le colonne nuove, così un backup recente si valida.
  await migraSessione(db);
  return db;
}

export async function esportaDati(): Promise<Istantanea> {
  const db = await apri();
  const tabelle = {} as Istantanea['tabelle'];
  for (const t of TABELLE) tabelle[t] = await db.getAllAsync<Riga>(`SELECT * FROM ${t} ORDER BY rowid`);
  return { tabelle };
}

type Db = Awaited<ReturnType<typeof apri>>;

const valoreAmmesso = (v: unknown) => v === null || typeof v === 'string' || typeof v === 'number';

// Il file arriva dall'esterno: si accettano solo tabelle note, colonne reali e valori semplici.
// Una tabella aggiunta dopo e assente (file di una versione precedente) si ripristina vuota.
async function valida(db: Db, istantanea: unknown): Promise<Istantanea> {
  const lette = (istantanea as Istantanea | null)?.tabelle;
  if (!lette || typeof lette !== 'object') throw new ErroreBackup('formato');
  const tabelle = {} as Istantanea['tabelle'];
  for (const t of TABELLE) {
    const righe = (tabelle[t] = lette[t] === undefined && AGGIUNTE_DOPO.includes(t) ? [] : lette[t]);
    if (!Array.isArray(righe)) throw new ErroreBackup('formato');
    const colonne = new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map(c => c.name));
    for (const riga of righe) {
      if (!riga || typeof riga !== 'object') throw new ErroreBackup('formato');
      for (const [c, v] of Object.entries(riga)) {
        if (!colonne.has(c) || !valoreAmmesso(v)) throw new ErroreBackup('formato');
      }
    }
  }
  return { tabelle };
}

export async function ripristinaDati(contenuto: unknown): Promise<void> {
  const db = await apri();
  const istantanea = await valida(db, contenuto);
  dimenticaConfermeInCorso();
  await db.withTransactionAsync(async () => {
    for (const t of TABELLE) {
      await db.runAsync(`DELETE FROM ${t}`);
      for (const riga of istantanea.tabelle[t]) {
        const colonne = Object.keys(riga);
        await db.runAsync(
          `INSERT INTO ${t} (${colonne.map(c => `"${c}"`).join(', ')}) VALUES (${colonne.map(() => '?').join(', ')})`,
          colonne.map(c => riga[c])
        );
      }
    }
  });
}
