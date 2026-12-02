import * as SQLite from 'expo-sqlite';
import { SCHEMA_SESSIONE } from './sessioni';
import { idYoutube } from './youtube';

export type Famiglia =
  | 'autoguarigione' | 'tara' | 'lalita' | 'sarasvati' | 'shiva' | 'altro'
  | 'respiro' | 'yoga' | 'corpo' | 'ayurveda' | 'timer';

export interface Preset {
  id: string;
  nome: string;
  famiglia?: Famiglia;
  durataSec?: number;
  praticaId?: string;
  mediaId?: string;
  link?: string;
  campana: boolean;
  // video/diretta restano leggibili per compatibilità con i vecchi backup; l’app usa il timer.
  modalita?: 'timer' | 'video' | 'diretta';
}

export type DatiPreset = Omit<Preset, 'id'>;

export interface DbPreset {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<unknown>;
  getAllAsync<T>(sql: string, params: (string | number | null)[]): Promise<T[]>;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS preset (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  famiglia TEXT,
  durata_sec INTEGER,
  pratica_id TEXT,
  media_id TEXT,
  link TEXT,
  campana INTEGER NOT NULL,
  modalita TEXT,
  creato INTEGER NOT NULL
);`;

interface Riga {
  id: string;
  nome: string;
  famiglia: Famiglia | null;
  durata_sec: number | null;
  pratica_id: string | null;
  media_id: string | null;
  link: string | null;
  campana: number;
  modalita: Preset['modalita'] | null;
}

function daRiga(r: Riga): Preset {
  const p: Preset = { id: r.id, nome: r.nome, campana: r.campana === 1 };
  if (r.famiglia !== null) p.famiglia = r.famiglia;
  if (r.durata_sec !== null) p.durataSec = r.durata_sec;
  if (r.pratica_id !== null) p.praticaId = r.pratica_id;
  if (r.media_id !== null) p.mediaId = r.media_id;
  if (r.link !== null) p.link = r.link;
  if (r.modalita !== null) p.modalita = 'timer';
  return p;
}

function valori(dati: DatiPreset): (string | number | null)[] {
  return [dati.nome, dati.famiglia ?? null, dati.durataSec ?? null, dati.praticaId ?? null, dati.mediaId ?? null,
    dati.link ?? null, dati.campana ? 1 : 0, dati.modalita ?? null];
}

let contatore = 0;
function nuovoId(): string {
  contatore += 1;
  return `p-${Date.now().toString(36)}-${contatore.toString(36)}`;
}

export async function creaPresetIn(db: DbPreset, dati: DatiPreset): Promise<string> {
  await db.execAsync(SCHEMA);
  const id = nuovoId();
  await db.runAsync(
    `INSERT INTO preset (id, nome, famiglia, durata_sec, pratica_id, media_id, link, campana, modalita, creato)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ...valori(dati), Date.now()]
  );
  return id;
}

export async function aggiornaPresetIn(db: DbPreset, id: string, dati: DatiPreset): Promise<void> {
  await db.execAsync(SCHEMA);
  await db.runAsync(
    `UPDATE preset SET nome = ?, famiglia = ?, durata_sec = ?, pratica_id = ?, media_id = ?, link = ?, campana = ?, modalita = ?
     WHERE id = ?`,
    [...valori(dati), id]
  );
}

export async function cancellaPresetIn(db: DbPreset, id: string): Promise<void> {
  await db.execAsync(SCHEMA);
  await db.runAsync('DELETE FROM preset WHERE id = ?', [id]);
}

export async function elencaPresetIn(db: DbPreset): Promise<Preset[]> {
  await db.execAsync(SCHEMA);
  const righe = await db.getAllAsync<Riga>('SELECT * FROM preset ORDER BY nome', []);
  return righe.map(daRiga);
}

export async function presetRecentiIn(db: DbPreset, limite: number): Promise<Preset[]> {
  await db.execAsync(SCHEMA);
  await db.execAsync(SCHEMA_SESSIONE);
  const righe = await db.getAllAsync<Riga>(
    `SELECT p.* FROM preset p
     LEFT JOIN (SELECT preset_id, MAX(fine) AS ultimo FROM sessione WHERE preset_id IS NOT NULL GROUP BY preset_id) s
       ON s.preset_id = p.id
     ORDER BY s.ultimo IS NULL, s.ultimo DESC, p.creato DESC, p.rowid DESC
     LIMIT ?`,
    [limite]
  );
  return righe.map(daRiga);
}

// I video arrivano da YouTube, incorporato in Pratica: il link del preset li porta con sé.
// Link e praticaId coincidono con le schede della knowledge base (pratica o riferimento al video).
const SEME: DatiPreset[] = [
  {
    nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione', praticaId: 'autoguarigione-ngalso-ii',
    modalita: 'timer', link: 'https://www.youtube.com/watch?v=APUaYeRC8g8&t=2s', durataSec: 900, campana: true
  },
  {
    nome: 'Autoguarigione II · lungo', famiglia: 'autoguarigione', praticaId: 'autoguarigione-ngalso-ii',
    modalita: 'timer', link: 'https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s', durataSec: 1800, campana: true
  },
  {
    nome: 'Tara Verde · mantra', famiglia: 'tara', praticaId: 'tara-verde-recitazione',
    modalita: 'timer', link: 'https://www.youtube.com/watch?v=eBopONbgNpQ&t=122s', durataSec: 600, campana: true
  },
  // Durate d'uso, modificabili prima dell'avvio: non sono la durata dei video.
  {
    nome: 'Yoga · pratica d’autunno', famiglia: 'yoga', praticaId: 'video-yoga-autunno-saraswati',
    modalita: 'timer', link: 'https://www.youtube.com/watch?v=qm-76fkIrVY', durataSec: 1800, campana: true
  },
  {
    nome: 'Yoga nidra', famiglia: 'yoga', praticaId: 'video-yoga-nidra-utente',
    modalita: 'timer', link: 'https://www.youtube.com/watch?v=AKNFGJmXvhg', durataSec: 1200, campana: true
  }
];

export async function semeSeVuotaIn(db: DbPreset): Promise<void> {
  await db.execAsync(SCHEMA);
  const presenti = await db.getAllAsync('SELECT id FROM preset LIMIT 1', []);
  if (presenti.length > 0) return;
  for (const dati of SEME) await creaPresetIn(db, dati);
}

let connessione: Promise<DbPreset> | null = null;

function apri(): Promise<DbPreset> {
  connessione ??= SQLite.openDatabaseAsync('lungta.db');
  return connessione;
}

export async function creaPreset(dati: DatiPreset): Promise<string> {
  return creaPresetIn(await apri(), dati);
}

export async function elencaPreset(): Promise<Preset[]> {
  return elencaPresetIn(await apri());
}

export async function aggiornaPreset(id: string, dati: DatiPreset): Promise<void> {
  return aggiornaPresetIn(await apri(), id, dati);
}

export async function cancellaPreset(id: string): Promise<void> {
  return cancellaPresetIn(await apri(), id);
}

export async function presetRecenti(limite = 3): Promise<Preset[]> {
  return presetRecentiIn(await apri(), limite);
}

export async function semeSeVuota(): Promise<void> {
  const db = await apri();
  await semeSeVuotaIn(db);
  await migraSemeIn(db);
}

export async function leggiPreset(id: string): Promise<Preset | null> {
  return (await elencaPreset()).find(p => p.id === id) ?? null;
}

export { SCHEMA as SCHEMA_PRESET };

// Migrazione del seme: blocco a sé, con la versione già applicata.
const SCHEMA_SEME = 'CREATE TABLE IF NOT EXISTS seme_preset (versione INTEGER NOT NULL);';
const VERSIONE_SEME = 1;

// Il seme di prima: corto senza link, lungo con il link di allora. Solo questi si aggiornano, se esistono.
const SEME_PRIMA: Record<string, string | null> = {
  'Autoguarigione II · corto': null,
  'Autoguarigione II · lungo': 'https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s'
};

// Una migrazione alla volta per database: chiamate sovrapposte aspettano la stessa promessa.
const migrazioni = new WeakMap<DbPreset, Promise<void>>();

// Porta i link YouTube a chi ha già il database: aggiorna i preset del seme di prima solo se l'utente non ne ha
// cambiato il link, e aggiunge le voci nuove una volta sola, così un preset cancellato non ritorna.
export function migraSemeIn(db: DbPreset): Promise<void> {
  const inCorso = migrazioni.get(db);
  if (inCorso) return inCorso;
  const promessa = migra(db).finally(() => migrazioni.delete(db));
  migrazioni.set(db, promessa);
  return promessa;
}

async function migra(db: DbPreset): Promise<void> {
  await db.execAsync(SCHEMA);
  await db.execAsync(SCHEMA_SEME);
  const [riga] = await db.getAllAsync<{ versione: number | null }>('SELECT MAX(versione) AS versione FROM seme_preset', []);
  if ((riga?.versione ?? 0) >= VERSIONE_SEME) return;
  for (const dati of SEME) {
    if (dati.nome in SEME_PRIMA) {
      const prima = SEME_PRIMA[dati.nome];
      await db.runAsync(
        'UPDATE preset SET link = ? WHERE nome = ? AND pratica_id = ? AND (link IS NULL OR link = ?)',
        [dati.link ?? null, dati.nome, dati.praticaId ?? null, prima]
      );
      continue;
    }
    // Non si duplica un preset che c'è già per nome o che porta già lo stesso video.
    const presenti = await db.getAllAsync<{ nome: string; link: string | null }>('SELECT nome, link FROM preset', []);
    const video = dati.link ? idYoutube(dati.link) : null;
    const giaPresente = presenti.some(p => p.nome === dati.nome || (video !== null && p.link !== null && idYoutube(p.link) === video));
    if (!giaPresente) await creaPresetIn(db, dati);
  }
  await db.runAsync('INSERT INTO seme_preset (versione) VALUES (?)', [VERSIONE_SEME]);
}
