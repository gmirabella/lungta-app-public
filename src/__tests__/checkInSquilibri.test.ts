import * as SQLite from 'expo-sqlite';
import { leggiSquilibri, rispondiSquilibri, ultimiSquilibri } from '../lib/checkIn';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

// Risposte di prova con testi fittizi.
const a = { testo: 'Risposta A', squilibri: ['vata'] };
const b = { testo: 'Risposta B', squilibri: ['vata', 'pitta'] };
const nessuno = { testo: 'Risposta C', squilibri: [] };

it('ogni risposta si salva subito, una per domanda, legata al giorno di apertura', async () => {
  expect(await leggiSquilibri('2026-10-04')).toBeNull();
  await rispondiSquilibri('2026-10-04', 'd1', a);
  await rispondiSquilibri('2026-10-04', 'd2', nessuno);
  expect(await rispondiSquilibri('2026-10-04', 'd1', b)).toEqual([
    { domandaId: 'd1', risposta: 'Risposta B', squilibri: ['vata', 'pitta'] },
    { domandaId: 'd2', risposta: 'Risposta C', squilibri: [] }
  ]);
  expect(await leggiSquilibri('2026-10-04')).toEqual([
    { domandaId: 'd1', risposta: 'Risposta B', squilibri: ['vata', 'pitta'] },
    { domandaId: 'd2', risposta: 'Risposta C', squilibri: [] }
  ]);
});

it('gli squilibri dell\'ultimo check-in valgono fino al successivo, senza doppioni', async () => {
  await rispondiSquilibri('2026-09-04', 'd1', { testo: 'Vecchia', squilibri: ['kapha'] });
  await rispondiSquilibri('2026-11-02', 'd1', a);
  await rispondiSquilibri('2026-11-02', 'd2', b);
  expect(await ultimiSquilibri()).toEqual(['vata', 'pitta']);
});

it('un check-in con le risposte tutte tolte non cancella il precedente', async () => {
  await rispondiSquilibri('2027-01-01', 'd1', { testo: 'Di dicembre', squilibri: ['kapha'] });
  await rispondiSquilibri('2027-01-30', 'd1', a);
  expect(await rispondiSquilibri('2027-01-30', 'd1', null)).toEqual([]);
  expect(await leggiSquilibri('2027-01-30')).toBeNull();
  expect(await ultimiSquilibri()).toEqual(['kapha']);
});

it('un check-in con sole risposte senza squilibri copre il precedente', async () => {
  await rispondiSquilibri('2027-03-01', 'd1', nessuno);
  expect(await ultimiSquilibri()).toEqual([]);
});
