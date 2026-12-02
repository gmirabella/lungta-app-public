import * as SQLite from 'expo-sqlite';
import { leggiConsiglio, salvaConsiglio } from '../lib/db';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('tiene separati il consiglio di base e quelli chiesti con un\'etichetta', async () => {
  await salvaConsiglio('2026-10-29', 'Base.', ['alfa']);
  await salvaConsiglio('2026-10-29', 'Con stato.', ['beta'], { statoId: 'stato-a' });
  await salvaConsiglio('2026-10-29', 'Con stato e zona.', ['gamma'], { statoId: 'stato-a', zonaId: 'zona-a' });

  expect(await leggiConsiglio('2026-10-29')).toEqual({ data: '2026-10-29', testo: 'Base.', praticaIds: ['alfa'] });
  expect(await leggiConsiglio('2026-10-29', { statoId: 'stato-a' })).toEqual({
    data: '2026-10-29', statoId: 'stato-a', testo: 'Con stato.', praticaIds: ['beta']
  });
  expect(await leggiConsiglio('2026-10-29', { statoId: 'stato-a', zonaId: 'zona-a' })).toMatchObject({ testo: 'Con stato e zona.' });
  expect(await leggiConsiglio('2026-10-29', { zonaId: 'zona-a' })).toBeNull();
  expect(await leggiConsiglio('2026-10-30', { statoId: 'stato-a' })).toBeNull();
});

it('un nuovo consiglio con le stesse etichette sostituisce il precedente', async () => {
  await salvaConsiglio('2026-10-31', 'Primo.', ['alfa'], { zonaId: 'zona-a' });
  await salvaConsiglio('2026-10-31', 'Secondo.', ['beta'], { zonaId: 'zona-a' });
  expect(await leggiConsiglio('2026-10-31', { zonaId: 'zona-a' })).toMatchObject({ testo: 'Secondo.', praticaIds: ['beta'] });
});
