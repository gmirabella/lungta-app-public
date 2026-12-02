jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import * as SQLite from 'expo-sqlite';
import { migraSessione, salvaSessione, sessioniTra } from '../lib/sessioni';
import { avvia, ferma } from '../lib/timer';

const VECCHIO_SCHEMA = `CREATE TABLE IF NOT EXISTS sessione (
  id TEXT PRIMARY KEY, preset_id TEXT, tipo TEXT NOT NULL, inizio TEXT NOT NULL, fine TEXT NOT NULL,
  pause TEXT NOT NULL, durata_effettiva_sec INTEGER NOT NULL, nota TEXT, stato_post TEXT
);`;

const colonne = async () => {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  return (await db.getAllAsync<{ name: string }>('PRAGMA table_info(sessione)')).map(c => c.name);
};

beforeAll(async () => {
  // Un database creato da una versione precedente, senza nome né pratica_id.
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(VECCHIO_SCHEMA);
  await db.runAsync(
    'INSERT INTO sessione (id, tipo, inizio, fine, pause, durata_effettiva_sec) VALUES (?, ?, ?, ?, ?, ?)',
    ['vecchia', 'meditazione', new Date(2026, 9, 26, 7).toISOString(), new Date(2026, 9, 26, 7, 10).toISOString(), '[]', 600]
  );
});

it('la migrazione aggiunge nome e pratica_id una volta sola e conserva le righe', async () => {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await migraSessione(db);
  await migraSessione(db);
  const c = await colonne();
  expect(c.filter(x => x === 'nome')).toHaveLength(1);
  expect(c.filter(x => x === 'pratica_id')).toHaveLength(1);
  const righe = await sessioniTra(new Date(2026, 9, 26), new Date(2026, 9, 27));
  expect(righe).toEqual([{ tipo: 'meditazione', inizio: new Date(2026, 9, 26, 7).toISOString(), durataEffettivaSec: 600 }]);
});

it('salvaSessione ricorda nome e pratica quando li riceve', async () => {
  const t0 = new Date(2026, 9, 28, 7).getTime();
  await salvaSessione(ferma(avvia(1500, t0), t0 + 1500_000), {
    tipo: 'autoguarigione',
    presetId: 'p1',
    praticaId: 'autoguarigione-2',
    nome: 'Autoguarigione II · corto'
  });
  const [s] = await sessioniTra(new Date(2026, 9, 28), new Date(2026, 9, 29));
  expect(s).toEqual({
    tipo: 'autoguarigione',
    inizio: new Date(t0).toISOString(),
    durataEffettivaSec: 1500,
    praticaId: 'autoguarigione-2',
    nome: 'Autoguarigione II · corto'
  });
});
