import * as SQLite from 'expo-sqlite';

// Check-in del ritmo lunare (semina, sguardo, squilibri): una riga per tipo e giorno di apertura, valori in JSON.
// I testi sono dati privati: non finiscono mai nei log.
export const SCHEMA_CHECK_IN = `CREATE TABLE IF NOT EXISTS check_in (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  giorno_lunare_data TEXT NOT NULL,
  valori TEXT NOT NULL,
  UNIQUE (tipo, giorno_lunare_data)
);`;

export interface Semina {
  mesePassato?: 'agitato' | 'neutro' | 'calmo';
  tema?: string;
  testo?: string;
  piano?: string;
}

let connessione: Promise<SQLite.SQLiteDatabase> | null = null;

function apri(): Promise<SQLite.SQLiteDatabase> {
  connessione ??= (async () => {
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_CHECK_IN);
    return db;
  })();
  return connessione;
}

export async function leggiSemina(apertura: string): Promise<Semina | null> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ valori: string }>(
    "SELECT valori FROM check_in WHERE tipo = 'semina' AND giorno_lunare_data = ?",
    [apertura]
  );
  return riga ? JSON.parse(riga.valori) : null;
}

// Unisce le modifiche alla semina già salvata; un campo vuoto si toglie.
export async function aggiornaSemina(apertura: string, modifiche: Partial<Semina>): Promise<Semina> {
  const unite: Record<string, unknown> = { ...(await leggiSemina(apertura)), ...modifiche };
  const semina = Object.fromEntries(Object.entries(unite).filter(([, v]) => typeof v === 'string' && v.trim() !== '')) as Semina;
  const db = await apri();
  // Una semina rimasta vuota non esiste: così non copre quella precedente.
  if (Object.keys(semina).length === 0) {
    await db.runAsync("DELETE FROM check_in WHERE tipo = 'semina' AND giorno_lunare_data = ?", [apertura]);
    return semina;
  }
  await db.runAsync(
    `INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, 'semina', ?, ?)
     ON CONFLICT(tipo, giorno_lunare_data) DO UPDATE SET valori = excluded.valori`,
    [`semina-${apertura}`, apertura, JSON.stringify(semina)]
  );
  return semina;
}

export async function ultimaSemina(): Promise<{ apertura: string; semina: Semina } | null> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ giorno_lunare_data: string; valori: string }>(
    // Le righe vuote rimaste da versioni precedenti si saltano.
    "SELECT giorno_lunare_data, valori FROM check_in WHERE tipo = 'semina' AND valori != '{}' ORDER BY giorno_lunare_data DESC LIMIT 1"
  );
  return riga ? { apertura: riga.giorno_lunare_data, semina: JSON.parse(riga.valori) } : null;
}

// Sguardo della luna piena: osservazione e domanda dell'AI, una per finestra del giorno 15.
export interface Sguardo {
  osservazione: string;
  domanda: string;
}

export async function leggiSguardo(apertura: string): Promise<Sguardo | null> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ valori: string }>(
    "SELECT valori FROM check_in WHERE tipo = 'sguardo' AND giorno_lunare_data = ?",
    [apertura]
  );
  return riga ? JSON.parse(riga.valori) : null;
}

// Vince il primo sguardo salvato per la finestra: restituisce quello rimasto nel database.
export async function salvaSguardo(apertura: string, sguardo: Sguardo): Promise<Sguardo> {
  const db = await apri();
  await db.runAsync(
    `INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, 'sguardo', ?, ?)
     ON CONFLICT(tipo, giorno_lunare_data) DO NOTHING`,
    [`sguardo-${apertura}`, apertura, JSON.stringify({ osservazione: sguardo.osservazione, domanda: sguardo.domanda })]
  );
  return (await leggiSguardo(apertura)) ?? sguardo;
}

// Squilibri del giorno 8: una risposta per domanda, con gli squilibri della knowledge base copiati al momento del tocco,
// così il punteggio non cambia se la voce viene corretta. Le risposte sono private: non finiscono mai nei log.
export interface RispostaSalvata {
  domandaId: string;
  risposta: string;
  squilibri: string[];
}

export async function leggiSquilibri(apertura: string): Promise<RispostaSalvata[] | null> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ valori: string }>(
    "SELECT valori FROM check_in WHERE tipo = 'squilibri' AND giorno_lunare_data = ?",
    [apertura]
  );
  return riga ? JSON.parse(riga.valori).risposte : null;
}

// Sostituisce la risposta della domanda; null la toglie.
export async function rispondiSquilibri(
  apertura: string,
  domandaId: string,
  risposta: { testo: string; squilibri: string[] } | null
): Promise<RispostaSalvata[]> {
  const altre = ((await leggiSquilibri(apertura)) ?? []).filter(r => r.domandaId !== domandaId);
  const risposte = risposta ? [...altre, { domandaId, risposta: risposta.testo, squilibri: risposta.squilibri }] : altre;
  risposte.sort((x, y) => (x.domandaId < y.domandaId ? -1 : x.domandaId > y.domandaId ? 1 : 0));
  const db = await apri();
  // Un check-in senza risposte non esiste: così non copre quello precedente.
  if (risposte.length === 0) {
    await db.runAsync("DELETE FROM check_in WHERE tipo = 'squilibri' AND giorno_lunare_data = ?", [apertura]);
    return risposte;
  }
  await db.runAsync(
    `INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, 'squilibri', ?, ?)
     ON CONFLICT(tipo, giorno_lunare_data) DO UPDATE SET valori = excluded.valori`,
    [`squilibri-${apertura}`, apertura, JSON.stringify({ risposte })]
  );
  return risposte;
}

// Gli squilibri dell'ultimo check-in salvato: restano validi fino al successivo, anche se uno viene saltato.
export async function ultimiSquilibri(): Promise<string[]> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ valori: string }>(
    "SELECT valori FROM check_in WHERE tipo = 'squilibri' ORDER BY giorno_lunare_data DESC LIMIT 1"
  );
  return riga ? squilibriAttivi(JSON.parse(riga.valori).risposte) : [];
}

// Gli squilibri indicati dalle risposte, senza doppioni, nell'ordine in cui compaiono.
export function squilibriAttivi(risposte: RispostaSalvata[]): string[] {
  return [...new Set(risposte.flatMap(r => r.squilibri))];
}
