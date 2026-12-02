import { render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import { leggiSguardo, salvaSguardo } from '../lib/checkIn';
import * as sguardo from '../lib/sguardo';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';
import { SchedaSguardo } from '../ui/SchedaSguardo';

jest.mock('../lib/sessioni', () => ({ sessioniTra: jest.fn().mockResolvedValue([]) }));
jest.mock('../lib/allenamenti', () => ({ ...jest.requireActual('../lib/allenamenti'), allenamentiTra: jest.fn().mockResolvedValue([]) }));

// Luna piena del 17 ottobre 2024: al mattino è il giorno lunare 15.
const lunaPiena = new Date(2024, 9, 17, 12);

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

function worker(body: unknown, ok = true) {
  const fetch = jest.fn().mockResolvedValue({ ok, status: ok ? 200 : 502, json: async () => body });
  globalThis.fetch = fetch as jest.Mock;
  return fetch;
}

it('mostra lo sguardo già salvato per la finestra, senza chiederlo di nuovo', async () => {
  await salvaSguardo('2024-10-17', { osservazione: 'Un\'osservazione salvata.', domanda: 'Una domanda salvata?' });
  const fetch = worker({});
  await render(<SchedaSguardo adesso={lunaPiena} />);
  expect(await screen.findByText('Un\'osservazione salvata.')).toBeOnTheScreen();
  expect(screen.getByText('Una domanda salvata?')).toBeOnTheScreen();
  expect(screen.getByText('Luna piena, lo sguardo')).toBeOnTheScreen();
  expect(fetch).not.toHaveBeenCalled();
});

it('il primo giorno della finestra lo chiede all\'AI, senza candidate, e lo salva', async () => {
  const fetch = worker({ osservazione: 'Nuova osservazione.', domanda: 'Nuova domanda?' });
  await render(<SchedaSguardo adesso={new Date(2024, 10, 15, 12)} />);
  expect(await screen.findByText('Nuova osservazione.')).toBeOnTheScreen();
  const corpo = JSON.parse(fetch.mock.calls[0][1].body);
  expect(corpo.tipo).toBe('sguardo');
  expect(corpo.candidati).toBeUndefined();
  await waitFor(async () => expect(await leggiSguardo('2024-11-15')).toEqual({ osservazione: 'Nuova osservazione.', domanda: 'Nuova domanda?' }));
});

it('un nuovo adesso nello stesso giorno, come al ritorno sulla tab, non rifà la richiesta', async () => {
  const calcolo = jest.spyOn(sguardo, 'sguardoDiOggi');
  worker({ osservazione: 'Una sola volta.', domanda: 'D?' });
  const scheda = await render(<SchedaSguardo adesso={new Date(2025, 0, 13, 9)} />);
  await scheda.rerender(<SchedaSguardo adesso={new Date(2025, 0, 13, 9, 1)} />);
  await screen.findByText('Una sola volta.');
  expect(calcolo).toHaveBeenCalledTimes(1);
  calcolo.mockRestore();
});

it('se l\'AI non risponde la scheda non compare', async () => {
  worker({}, false);
  await render(<SchedaSguardo adesso={new Date(2024, 11, 15, 12)} />);
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  expect(screen.queryByText('Luna piena, lo sguardo')).toBeNull();
});
