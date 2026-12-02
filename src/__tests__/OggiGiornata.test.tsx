import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, AppStateStatus } from 'react-native';
import OggiRoute from '../../app/(tabs)/index';
import { svuota } from '../test/sqliteFinto';
import { salvaLuogo } from '../lib/luogo';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb])
}));

const statoIniziale = AppState.currentState;
beforeEach(() => {
  svuota();
  AppState.currentState = 'active';
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
});
afterEach(() => { AppState.currentState = statoIniziale; jest.restoreAllMocks(); jest.useRealTimers(); });

it('la Home aperta attraversa mezzanotte e mostra il giorno nuovo senza richieste personali', async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 59, 59), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  const vista = await render(<OggiRoute />);
  expect(screen.getByText('domenica 1 novembre')).toBeOnTheScreen();
  await act(async () => { jest.advanceTimersByTime(1100); });
  expect(screen.getByText('lunedì 2 novembre')).toBeOnTheScreen();
  const richieste = (globalThis.fetch as jest.Mock).mock.calls.map(([, init]) => JSON.parse(init.body));
  expect(richieste.every(r => r.tipo === 'lettura_giorno')).toBe(true);
  await vista.unmount();
});

it('al ritorno dal background mostra subito il giorno corrente e rimuove i listener allo smontaggio', async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 1, 22), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  const cambi: Array<(stato: AppStateStatus) => void> = [];
  const rimuovi: jest.Mock[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((tipo, cb) => {
    if (tipo === 'change') cambi.push(cb);
    const remove = jest.fn();
    rimuovi.push(remove);
    return { remove };
  });
  const vista = await render(<OggiRoute />);
  await act(async () => { cambi.forEach(cb => cb('background')); });
  jest.setSystemTime(new Date(2026, 10, 2, 8));
  await act(async () => { cambi.forEach(cb => cb('active')); });
  expect(screen.getByText('lunedì 2 novembre')).toBeOnTheScreen();
  const richieste = (globalThis.fetch as jest.Mock).mock.calls.map(([, init]) => JSON.parse(init.body));
  expect(richieste.every(r => r.tipo === 'lettura_giorno')).toBe(true);
  await vista.unmount();
  expect(rimuovi.length).toBeGreaterThan(0);
  expect(rimuovi.every(remove => remove.mock.calls.length === 1)).toBe(true);
});

it('aggiorna la lettura quando cambia il giorno nel luogo scelto, anche se il giorno del telefono resta uguale', async () => {
  jest.useFakeTimers({ now: new Date(2026, 10, 1, 16, 59, 59), doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
  await salvaLuogo({ nome: 'Luogo di prova', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
  const richieste = () => (globalThis.fetch as jest.Mock).mock.calls.map(([, init]) => JSON.parse(init.body));
  await render(<OggiRoute />);
  await waitFor(() => expect(richieste().some(r => r.giornoLocale === '2026-11-01')).toBe(true));
  await act(async () => { jest.advanceTimersByTime(1100); });
  await waitFor(() => expect(richieste().some(r => r.giornoLocale === '2026-11-02')).toBe(true));
  expect(screen.getByText('domenica 1 novembre')).toBeOnTheScreen();
  expect(richieste().every(r => r.tipo === 'lettura_giorno')).toBe(true);
});
