import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import { AppState } from 'react-native';
import * as checkIn from '../lib/checkIn';
import { aggiornaSemina, leggiSemina } from '../lib/checkIn';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';
import { SchedaSemina } from '../ui/SchedaSemina';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('un tocco sul mese passato e sul tema li salva subito, senza conferma', async () => {
  await render(<SchedaSemina apertura="2026-10-04" />);
  await fireEvent.press(await screen.findByRole('button', { name: 'calmo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'radicamento' }));
  expect(await leggiSemina('2026-10-04')).toEqual({ mesePassato: 'calmo', tema: 'radicamento' });
  expect(screen.getByRole('button', { name: 'calmo' })).toBeSelected();
});

it('testo e piano si salvano quando si finisce di scrivere', async () => {
  await render(<SchedaSemina apertura="2026-10-05" />);
  const testo = await screen.findByLabelText('testo della semina');
  await fireEvent.changeText(testo, 'Un testo.');
  await fireEvent(testo, 'endEditing');
  const piano = screen.getByLabelText('piano della semina');
  expect(piano.props.placeholder).toBe('quando… allora…');
  await fireEvent.changeText(piano, 'quando x, allora y');
  await fireEvent(piano, 'endEditing');
  expect(await leggiSemina('2026-10-05')).toEqual({ testo: 'Un testo.', piano: 'quando x, allora y' });
});

it('riaprendo la scheda nella stessa finestra ritrova quanto già scritto', async () => {
  await aggiornaSemina('2026-10-06', { mesePassato: 'agitato', testo: 'Già scritto.' });
  await render(<SchedaSemina apertura="2026-10-06" />);
  expect(await screen.findByDisplayValue('Già scritto.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'agitato' })).toBeSelected();
});

it('un secondo tocco sul tema lo toglie', async () => {
  await render(<SchedaSemina apertura="2026-10-07" />);
  await fireEvent.press(await screen.findByRole('button', { name: 'salute' }));
  await fireEvent.press(screen.getByRole('button', { name: 'salute' }));
  expect(await leggiSemina('2026-10-07')).toBeNull();
});

describe('salvataggio durante la scrittura', () => {
  afterEach(() => jest.restoreAllMocks());

  it('il testo si salva mentre si scrive, anche senza chiudere il campo', async () => {
    await render(<SchedaSemina apertura="2026-10-08" />);
    await fireEvent.changeText(await screen.findByLabelText('testo della semina'), 'Scritto e lasciato lì.');
    await waitFor(async () => expect(await leggiSemina('2026-10-08')).toEqual({ testo: 'Scritto e lasciato lì.' }), { timeout: 3000 });
  });

  it('chiudendo la scheda subito dopo aver scritto il piano non si perde', async () => {
    const scheda = await render(<SchedaSemina apertura="2026-10-09" />);
    await fireEvent.changeText(await screen.findByLabelText('piano della semina'), 'quando x, allora y');
    await scheda.unmount();
    await waitFor(async () => expect(await leggiSemina('2026-10-09')).toEqual({ piano: 'quando x, allora y' }));
  });

  it('andando in background il testo si salva subito', async () => {
    let cambio: (stato: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb) => {
      cambio = cb as (stato: string) => void;
      return { remove: jest.fn() } as never;
    });
    await render(<SchedaSemina apertura="2026-10-10" />);
    await fireEvent.changeText(await screen.findByLabelText('testo della semina'), 'Prima di uscire.');
    await act(async () => cambio('background'));
    await waitFor(async () => expect(await leggiSemina('2026-10-10')).toEqual({ testo: 'Prima di uscire.' }), { timeout: 300 });
  });

  it('due tocchi rapidi sullo stesso tema lo tolgono', async () => {
    await render(<SchedaSemina apertura="2026-10-11" />);
    // La scrittura resta in corso finché il test non la libera: il secondo tocco arriva prima che finisca.
    const vera = checkIn.aggiornaSemina;
    let libera: () => void = () => {};
    const attesa = new Promise<void>(r => (libera = r));
    jest.spyOn(checkIn, 'aggiornaSemina').mockImplementation(async (a, m) => {
      await attesa;
      return vera(a, m);
    });
    const tema = await screen.findByRole('button', { name: 'chiarezza' });
    await fireEvent.press(tema);
    await fireEvent.press(screen.getByRole('button', { name: 'chiarezza' }));
    expect(screen.getByRole('button', { name: 'chiarezza' })).not.toBeSelected();
    await act(async () => libera());
    await waitFor(async () => expect(await leggiSemina('2026-10-11')).toBeNull());
  });

  it('se il salvataggio non riesce una riga lo dice', async () => {
    jest.spyOn(checkIn, 'aggiornaSemina').mockRejectedValue(new Error('disco pieno'));
    await render(<SchedaSemina apertura="2026-10-12" />);
    await fireEvent.press(await screen.findByRole('button', { name: 'neutro' }));
    expect(await screen.findByText('Non è stato possibile salvare la semina.')).toBeOnTheScreen();
  });
});
