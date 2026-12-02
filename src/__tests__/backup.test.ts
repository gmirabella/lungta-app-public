jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { creaBackup, ripristinaBackup } from '../lib/backup/backup';
import { cifra } from '../lib/backup/cifra';
import { esportaDati } from '../lib/backup/dati';
import { alternaAllenamento } from '../lib/allenamenti';
import { creaPreset } from '../lib/preset';
import { svuota } from '../test/sqliteFinto';

const VELOCE = { N: 2 ** 10, r: 8, p: 1 };

beforeEach(() => svuota());

describe('backup cifrato', () => {
  it('ripristina dal file con la passphrase giusta', async () => {
    await creaPreset({ nome: 'Mattina', campana: false });
    const prima = await esportaDati();
    const file = await creaBackup('pioggia sottile', VELOCE);
    svuota();

    await ripristinaBackup(file, 'pioggia sottile');
    expect(await esportaDati()).toEqual(prima);
  });

  it('con la passphrase sbagliata non tocca i dati presenti', async () => {
    await creaPreset({ nome: 'Mattina', campana: false });
    const file = await creaBackup('pioggia sottile', VELOCE);
    await alternaAllenamento('sparring', '2026-10-29');
    const attuali = await esportaDati();

    await expect(ripristinaBackup(file, 'pioggia forte')).rejects.toMatchObject({ codice: 'non_leggibile' });
    expect(await esportaDati()).toEqual(attuali);
  });

  it('se una riga viola un vincolo a metà ripristino, annulla tutto', async () => {
    await alternaAllenamento('sparring', '2026-10-29');
    const attuali = await esportaDati();
    const rotto = {
      tabelle: { ...attuali.tabelle, allenamento: [], consiglio: [{ data: '2026-10-29', pratica_ids: '[]', timestamp: 1 }] }
    };
    const file = await cifra(JSON.stringify(rotto), 'pioggia sottile', VELOCE);

    await expect(ripristinaBackup(file, 'pioggia sottile')).rejects.toThrow();
    expect(await esportaDati()).toEqual(attuali);
  });

  it('rifiuta un contenuto con colonne sconosciute senza scrivere nulla', async () => {
    await alternaAllenamento('sparring', '2026-10-29');
    const attuali = await esportaDati();
    const estraneo = { tabelle: { ...attuali.tabelle, preset: [{ id: 'x', 'nome) VALUES (1); DROP TABLE sessione; --': 1 }] } };
    const file = await cifra(JSON.stringify(estraneo), 'pioggia sottile', VELOCE);

    await expect(ripristinaBackup(file, 'pioggia sottile')).rejects.toMatchObject({ codice: 'formato' });
    expect(await esportaDati()).toEqual(attuali);
  });
});
