import { connessioneCiclo } from './connessione';

// Luogo di riferimento condiviso da tutti i calendari: fuso per i giorni civili, coordinate per i calcoli locali.
export interface Luogo {
  nome: string;
  latitudine: number;
  longitudine: number;
  fuso: string;
}

export const LUOGO_PREDEFINITO: Luogo = { nome: 'Milano', latitudine: 45.4642, longitudine: 9.19, fuso: 'Europe/Rome' };

export const SCHEMA_LUOGO = `CREATE TABLE IF NOT EXISTS luogo (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nome TEXT NOT NULL,
  latitudine REAL NOT NULL,
  longitudine REAL NOT NULL,
  fuso TEXT NOT NULL
);`;

export type EsitoLuogo = { ok: true; luogo: Luogo } | { ok: false; errore: string };
interface LuogoGrezzo { nome: unknown; latitudine: unknown; longitudine: unknown; fuso: unknown }

function numero(valore: unknown): number {
  if (typeof valore === 'number') return valore;
  if (typeof valore !== 'string' || !/^\s*[-+]?\d+([.,]\d+)?\s*$/.test(valore)) return NaN;
  return Number(valore.trim().replace(',', '.'));
}

export function fusoValido(fuso: unknown): fuso is string {
  if (typeof fuso !== 'string' || !fuso.trim()) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: fuso });
    return true;
  } catch { return false; }
}

export function validaLuogo(grezzo: LuogoGrezzo): EsitoLuogo {
  const nome = typeof grezzo.nome === 'string' ? grezzo.nome.trim() : '';
  const latitudine = numero(grezzo.latitudine), longitudine = numero(grezzo.longitudine);
  if (!nome) return { ok: false, errore: 'Il nome del luogo è vuoto.' };
  if (!Number.isFinite(latitudine) || latitudine < -90 || latitudine > 90) return { ok: false, errore: 'La latitudine va da −90 a 90 gradi.' };
  if (!Number.isFinite(longitudine) || longitudine < -180 || longitudine > 180) return { ok: false, errore: 'La longitudine va da −180 a 180 gradi.' };
  if (!fusoValido(grezzo.fuso)) return { ok: false, errore: 'Il fuso non è riconosciuto.' };
  return { ok: true, luogo: { nome, latitudine, longitudine, fuso: grezzo.fuso.trim() } };
}

async function apri() {
  const db = await connessioneCiclo();
  await db.execAsync(SCHEMA_LUOGO);
  return db;
}

// La riga può arrivare da un backup: si rivalida a ogni lettura e, se non regge, vale Milano.
export async function luogoCorrente(): Promise<Luogo> {
  const riga = await (await apri()).getFirstAsync<LuogoGrezzo>('SELECT nome, latitudine, longitudine, fuso FROM luogo WHERE id = 1');
  if (!riga) return LUOGO_PREDEFINITO;
  const esito = validaLuogo(riga);
  return esito.ok ? esito.luogo : LUOGO_PREDEFINITO;
}

export async function salvaLuogo(luogo: Luogo): Promise<Luogo> {
  const esito = validaLuogo(luogo);
  if (!esito.ok) throw new Error(esito.errore);
  const { nome, latitudine, longitudine, fuso } = esito.luogo;
  await (await apri()).runAsync(
    `INSERT INTO luogo (id, nome, latitudine, longitudine, fuso) VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, latitudine = excluded.latitudine, longitudine = excluded.longitudine, fuso = excluded.fuso`,
    [nome, latitudine, longitudine, fuso]
  );
  return esito.luogo;
}
