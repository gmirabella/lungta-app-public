import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import * as checkIn from '../lib/checkIn';
import { leggiSquilibri, rispondiSquilibri } from '../lib/checkIn';
import type { DomandaSquilibrio } from '../lib/squilibri';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';
import { SchedaSquilibri } from '../ui/SchedaSquilibri';

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

// Domande di prova con testi fittizi: nessun contenuto della knowledge base viene inventato.
const domande: DomandaSquilibrio[] = [
  { id: 'd1', testo: 'Prima domanda?', risposte: [{ testo: 'Uno A', squilibri: ['vata'] }, { testo: 'Uno B', squilibri: [] }] },
  { id: 'd2', testo: 'Seconda domanda?', risposte: [{ testo: 'Due A', squilibri: ['pitta'] }, { testo: 'Due B', squilibri: ['kapha'] }] }
];

it('mostra le domande e un tocco su una risposta la salva subito, senza conferma', async () => {
  await render(<SchedaSquilibri apertura="2026-10-04" domande={domande} />);
  expect(screen.getByText('Prima domanda?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Uno A' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Due B' }));
  expect(screen.getByRole('button', { name: 'Uno A' })).toBeSelected();
  await waitFor(async () =>
    expect(await leggiSquilibri('2026-10-04')).toEqual([
      { domandaId: 'd1', risposta: 'Uno A', squilibri: ['vata'] },
      { domandaId: 'd2', risposta: 'Due B', squilibri: ['kapha'] }
    ])
  );
});

it('un\'altra risposta alla stessa domanda sostituisce la prima, un secondo tocco la toglie', async () => {
  await render(<SchedaSquilibri apertura="2026-10-05" domande={domande} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Due A' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Due B' }));
  expect(screen.getByRole('button', { name: 'Due A' })).not.toBeSelected();
  await waitFor(async () => expect(await leggiSquilibri('2026-10-05')).toEqual([{ domandaId: 'd2', risposta: 'Due B', squilibri: ['kapha'] }]));
  await fireEvent.press(screen.getByRole('button', { name: 'Due B' }));
  await waitFor(async () => expect(await leggiSquilibri('2026-10-05')).toBeNull());
});

it('riaprendo la scheda nella stessa finestra ritrova le risposte date', async () => {
  await rispondiSquilibri('2026-10-06', 'd1', { testo: 'Uno B', squilibri: [] });
  await render(<SchedaSquilibri apertura="2026-10-06" domande={domande} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Uno B' })).toBeSelected());
});

it('se il salvataggio non riesce lo dice', async () => {
  jest.spyOn(checkIn, 'rispondiSquilibri').mockRejectedValueOnce(new Error('database non disponibile'));
  await render(<SchedaSquilibri apertura="2026-10-07" domande={domande} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Uno A' }));
  expect(await screen.findByText('Non è stato possibile salvare le risposte.')).toBeOnTheScreen();
});
