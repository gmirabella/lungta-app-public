import * as SQLite from 'expo-sqlite';
import { leggiSguardo, salvaSguardo } from '../lib/checkIn';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('lo sguardo si salva nel check-in del giorno di apertura e si rilegge', async () => {
  expect(await leggiSguardo('2026-11-24')).toBeNull();
  await salvaSguardo('2026-11-24', { osservazione: 'Un\'osservazione.', domanda: 'Una domanda?' });
  expect(await leggiSguardo('2026-11-24')).toEqual({ osservazione: 'Un\'osservazione.', domanda: 'Una domanda?' });
  expect(await leggiSguardo('2026-12-24')).toBeNull();
});

it('se due sguardi arrivano per la stessa finestra vince il primo salvato', async () => {
  await salvaSguardo('2027-01-24', { osservazione: 'Primo.', domanda: 'D1?' });
  expect(await salvaSguardo('2027-01-24', { osservazione: 'Secondo.', domanda: 'D2?' })).toEqual({ osservazione: 'Primo.', domanda: 'D1?' });
  expect(await leggiSguardo('2027-01-24')).toEqual({ osservazione: 'Primo.', domanda: 'D1?' });
});
