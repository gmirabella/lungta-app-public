import * as SQLite from 'expo-sqlite';
import { salvaSessione, sessioniTra } from '../lib/sessioni';
import { avvia, ferma } from '../lib/timer';
import { sqliteInMemoria } from '../test-utils/sqliteInMemoria';

beforeEach(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('legge le sessioni iniziate nel periodo, inizio incluso e fine esclusa', async () => {
  const lunedi = new Date(2026, 9, 26, 0, 0).getTime();
  const domenicaSera = new Date(2026, 10, 1, 23, 50).getTime();
  const lunediDopo = new Date(2026, 10, 2, 0, 0).getTime();
  await salvaSessione(ferma(avvia(600, lunedi), lunedi + 600_000), { tipo: 'meditazione' });
  await salvaSessione(ferma(avvia(600, domenicaSera), domenicaSera + 300_000), { tipo: 'pranayama' });
  await salvaSessione(ferma(avvia(600, lunediDopo), lunediDopo + 300_000), { tipo: 'pranayama' });

  const lette = await sessioniTra(new Date(2026, 9, 26), new Date(2026, 10, 2));

  expect(lette).toEqual([
    { tipo: 'meditazione', inizio: new Date(lunedi).toISOString(), durataEffettivaSec: 600 },
    { tipo: 'pranayama', inizio: new Date(domenicaSera).toISOString(), durataEffettivaSec: 300 }
  ]);
});

it('riporta la pratica dell\'Archivio legata alla sessione, se c\'è', async () => {
  const inizio = new Date(2026, 9, 27, 8, 0).getTime();
  await salvaSessione(ferma(avvia(600, inizio), inizio + 600_000), { tipo: 'pranayama', praticaId: 'alfa' });
  const lette = await sessioniTra(new Date(2026, 9, 27), new Date(2026, 9, 28));
  expect(lette).toEqual([{ tipo: 'pranayama', inizio: new Date(inizio).toISOString(), durataEffettivaSec: 600, praticaId: 'alfa' }]);
});
