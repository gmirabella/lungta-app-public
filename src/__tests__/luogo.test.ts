jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import * as SQLite from 'expo-sqlite';
import { esportaDati, ripristinaDati } from '../lib/backup/dati';
import { LUOGO_PREDEFINITO, luogoCorrente, salvaLuogo, validaLuogo } from '../lib/luogo';
import { svuota } from '../test/sqliteFinto';

beforeEach(() => svuota());

describe('luogo dei calendari', () => {
  it('parte da Milano nel fuso Europe/Rome', async () => {
    expect(await luogoCorrente()).toEqual({ nome: 'Milano', latitudine: 45.4642, longitudine: 9.19, fuso: 'Europe/Rome' });
    expect(LUOGO_PREDEFINITO.fuso).toBe('Europe/Rome');
  });

  it('accetta la virgola decimale e rifiuta coordinate o fusi impossibili', () => {
    expect(validaLuogo({ nome: ' Torino ', latitudine: '45,07', longitudine: '7,69', fuso: 'Europe/Rome' }))
      .toEqual({ ok: true, luogo: { nome: 'Torino', latitudine: 45.07, longitudine: 7.69, fuso: 'Europe/Rome' } });
    expect(validaLuogo({ nome: 'X', latitudine: '91', longitudine: '0', fuso: 'Europe/Rome' })).toMatchObject({ ok: false });
    expect(validaLuogo({ nome: 'X', latitudine: '0', longitudine: '181', fuso: 'Europe/Rome' })).toMatchObject({ ok: false });
    expect(validaLuogo({ nome: 'X', latitudine: '0', longitudine: '0', fuso: 'Europa/Milano' })).toMatchObject({ ok: false, errore: 'Il fuso non è riconosciuto.' });
    expect(validaLuogo({ nome: '  ', latitudine: '0', longitudine: '0', fuso: 'UTC' })).toMatchObject({ ok: false });
    expect(validaLuogo({ nome: 'X', latitudine: 'abc', longitudine: '0', fuso: 'UTC' })).toMatchObject({ ok: false });
  });

  it('salva e rilegge il luogo scelto', async () => {
    await salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    expect(await luogoCorrente()).toEqual({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
  });

  it('una riga ripristinata non valida torna a Milano', async () => {
    await salvaLuogo({ nome: 'Torino', latitudine: 45.07, longitudine: 7.69, fuso: 'Europe/Rome' });
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.runAsync("UPDATE luogo SET fuso = 'Nessun/Fuso' WHERE id = 1");
    expect(await luogoCorrente()).toEqual(LUOGO_PREDEFINITO);
  });

  it('entra nel backup ed è facoltativo nei backup precedenti', async () => {
    await salvaLuogo({ nome: 'Torino', latitudine: 45.07, longitudine: 7.69, fuso: 'Europe/Rome' });
    const prima = await esportaDati();
    expect(prima.tabelle).toHaveProperty('luogo', [expect.objectContaining({ nome: 'Torino' })]);
    svuota();
    await ripristinaDati(prima);
    expect((await luogoCorrente()).nome).toBe('Torino');
    const vecchie = { ...prima.tabelle } as Record<string, unknown>;
    delete vecchie.luogo;
    await ripristinaDati({ tabelle: vecchie });
    expect(await luogoCorrente()).toEqual(LUOGO_PREDEFINITO);
  });
});
