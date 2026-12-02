jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { esportaDati, ripristinaDati } from '../lib/backup/dati';
import { alternaAllenamento } from '../lib/allenamenti';
import { aggiornaSemina } from '../lib/checkIn';
import { segnaInizioCiclo } from '../lib/ciclo';
import { salvaConsiglio } from '../lib/db';
import { salvaImpostazioni } from '../lib/impostazioni';
import { creaPraticaPersonale } from '../lib/pratichePersonali';
import { creaPreset } from '../lib/preset';
import { annotaSessione, salvaSessione } from '../lib/sessioni';
import { avvia, ferma, pausa, riprendi } from '../lib/timer';
import { svuota } from '../test/sqliteFinto';
import * as SQLite from 'expo-sqlite';
import { SCHEMA_SINTONIA } from '../lib/sintonia';

async function popola() {
  const presetId = await creaPreset({ nome: 'Sera · 20 min', famiglia: 'respiro', durataSec: 1200, campana: true });
  const minuto = 60_000;
  const t0 = Date.UTC(2026, 9, 28, 18);
  const timer = ferma(riprendi(pausa(avvia(1200, t0), t0 + 5 * minuto), t0 + 6 * minuto), t0 + 21 * minuto);
  const sessioneId = await salvaSessione(timer, { tipo: 'pranayama', presetId, praticaId: 'nadi-shodhana', nome: 'Sera · 20 min' });
  await annotaSessione(sessioneId!, { nota: 'Respiro lento', statoPost: 'calma' });
  await alternaAllenamento('muay_thai', '2026-10-27');
  await segnaInizioCiclo('2026-10-20');
  await salvaImpostazioni({ durataCiclo: 30, tradizioniAttive: ['gelug_ngalso', 'yoga'] });
  await salvaConsiglio('2026-10-28', 'Un testo del giorno.', ['nadi-shodhana']);
  await creaPraticaPersonale({ nome: 'Respiro del corso', tipo: 'pranayama', durataMin: 12 });
  await aggiornaSemina('2026-10-10', { mesePassato: 'neutro', testo: 'Un testo privato.' });
}

beforeEach(() => svuota());

describe('dati del backup', () => {
  it('porta con sé la sintonia confermata e accetta backup precedenti senza sintonia', async () => {
    await popola();
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_SINTONIA);
    await db.runAsync('INSERT INTO sintonia VALUES (?, ?, ?, ?, ?)', ['2026-11-01', '{"stati":[],"zone":[]}', 'prova', '{}', 1]);
    const prima = await esportaDati();
    expect(prima.tabelle).toHaveProperty('sintonia', [expect.objectContaining({ data: '2026-11-01' })]);
    svuota();
    await ripristinaDati(prima);
    expect(await esportaDati()).toEqual(prima);
    const vecchie = { ...prima.tabelle } as Record<string, unknown>;
    delete vecchie.sintonia;
    delete vecchie.sintonia_risposte;
    await ripristinaDati({ tabelle: vecchie });
    expect((await esportaDati()).tabelle).toHaveProperty('sintonia', []);
  });
  it('esportare, cancellare e ripristinare restituisce gli stessi dati', async () => {
    await popola();
    const prima = await esportaDati();
    expect(prima.tabelle.sessione).toHaveLength(1);
    expect(prima.tabelle.preset.length).toBeGreaterThan(0);
    expect(prima.tabelle.allenamento).toHaveLength(1);
    expect(prima.tabelle.inizio_ciclo).toHaveLength(1);
    expect(prima.tabelle.impostazioni).toHaveLength(1);
    expect(prima.tabelle.consiglio).toHaveLength(1);
    expect(prima.tabelle.pratica_personale).toHaveLength(1);
    expect(prima.tabelle.check_in).toHaveLength(1);

    svuota();
    expect((await esportaDati()).tabelle.sessione).toHaveLength(0);

    await ripristinaDati(prima);
    expect(await esportaDati()).toEqual(prima);
  });

  it('un file che non conosce ancora una tabella si ripristina, con quella tabella vuota', async () => {
    await popola();
    const { pratica_personale: _assente, ...vecchie } = (await esportaDati()).tabelle;
    await ripristinaDati({ tabelle: vecchie });
    const dopo = await esportaDati();
    expect(dopo.tabelle.sessione).toHaveLength(1);
    expect(dopo.tabelle.pratica_personale).toEqual([]);
  });

  it('un file di prima dei check-in si ripristina, con i check-in vuoti', async () => {
    await popola();
    const { check_in: _assente, ...vecchie } = (await esportaDati()).tabelle;
    await ripristinaDati({ tabelle: vecchie });
    const dopo = await esportaDati();
    expect(dopo.tabelle.pratica_personale).toHaveLength(1);
    expect(dopo.tabelle.check_in).toEqual([]);
  });

  it('il backup porta con sé nome e pratica della sessione', async () => {
    await popola();
    const [sessione] = (await esportaDati()).tabelle.sessione;
    expect(sessione).toMatchObject({ nome: 'Sera · 20 min', pratica_id: 'nadi-shodhana' });
  });

  it('un file di prima del nome della sessione si ripristina, con il nome vuoto', async () => {
    await popola();
    const tabelle = (await esportaDati()).tabelle;
    const vecchie = { ...tabelle, sessione: tabelle.sessione.map(({ nome: _n, ...r }) => r) };
    await ripristinaDati({ tabelle: vecchie });
    const [sessione] = (await esportaDati()).tabelle.sessione;
    expect(sessione).toMatchObject({ tipo: 'pranayama', nome: null });
  });

  it('un file senza le tabelle di sempre resta rifiutato e non cancella nulla', async () => {
    await popola();
    await expect(ripristinaDati({ tabelle: {} })).rejects.toMatchObject({ codice: 'formato' });
    expect((await esportaDati()).tabelle.sessione).toHaveLength(1);
  });
});
