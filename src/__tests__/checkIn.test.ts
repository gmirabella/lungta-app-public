import * as SQLite from 'expo-sqlite';
import { aggiornaSemina, leggiSemina, ultimaSemina } from '../lib/checkIn';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('una semina si compone un pezzo alla volta e resta legata al giorno di apertura', async () => {
  expect(await leggiSemina('2026-10-04')).toBeNull();
  await aggiornaSemina('2026-10-04', { mesePassato: 'calmo' });
  await aggiornaSemina('2026-10-04', { tema: 'tema-a', testo: 'Un testo.' });
  expect(await aggiornaSemina('2026-10-04', { piano: 'quando x, allora y', testo: '' })).toEqual({
    mesePassato: 'calmo', tema: 'tema-a', piano: 'quando x, allora y'
  });
  expect(await leggiSemina('2026-10-04')).toEqual({ mesePassato: 'calmo', tema: 'tema-a', piano: 'quando x, allora y' });
});

it('l\'ultima semina salvata resta valida anche se la successiva viene saltata', async () => {
  await aggiornaSemina('2026-09-04', { tema: 'tema-vecchio' });
  await aggiornaSemina('2026-11-02', { tema: 'tema-nuovo' });
  expect(await ultimaSemina()).toEqual({ apertura: '2026-11-02', semina: { tema: 'tema-nuovo' } });
});

it('una semina toccata e poi svuotata non cancella la precedente', async () => {
  await aggiornaSemina('2027-01-01', { tema: 'tema-dicembre' });
  await aggiornaSemina('2027-01-30', { tema: 'tema-vuoto' });
  expect(await aggiornaSemina('2027-01-30', { tema: '' })).toEqual({});
  expect(await leggiSemina('2027-01-30')).toBeNull();
  expect(await ultimaSemina()).toEqual({ apertura: '2027-01-01', semina: { tema: 'tema-dicembre' } });
});
