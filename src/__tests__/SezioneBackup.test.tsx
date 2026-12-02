import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
jest.mock('../lib/backup/file', () => ({ salvaFileBackup: jest.fn(), leggiFileBackup: jest.fn() }));

import { SezioneBackup } from '../ui/SezioneBackup';
import { decifra } from '../lib/backup/cifra';
import { esportaDati } from '../lib/backup/dati';
import * as file from '../lib/backup/file';
import { alternaAllenamento } from '../lib/allenamenti';
import { svuota } from '../test/sqliteFinto';

const salva = file.salvaFileBackup as jest.Mock;
const leggi = file.leggiFileBackup as jest.Mock;

beforeEach(() => {
  svuota();
  jest.clearAllMocks();
});

async function scriviPassphrase(testo: string) {
  await fireEvent.changeText(screen.getByLabelText('Passphrase del backup'), testo);
}

it('esporta un file cifrato con la passphrase scelta', async () => {
  await alternaAllenamento('muay_thai', '2026-10-29');
  await render(<SezioneBackup />);
  await scriviPassphrase('vento del nord');
  await fireEvent.press(screen.getByRole('button', { name: 'Esporta backup' }));

  expect(await screen.findByText('Backup salvato.')).toBeOnTheScreen();
  const contenuto = salva.mock.calls[0][0] as string;
  expect(JSON.parse(await decifra(contenuto, 'vento del nord'))).toEqual(await esportaDati());
  expect(screen.getByLabelText('Passphrase del backup')).toHaveProp('value', '');
}, 20000);

it('non esporta con una passphrase troppo corta', async () => {
  await render(<SezioneBackup />);
  await scriviPassphrase('breve');
  await fireEvent.press(screen.getByRole('button', { name: 'Esporta backup' }));

  expect(await screen.findByText('Serve una passphrase di almeno 8 caratteri.')).toBeOnTheScreen();
  expect(salva).not.toHaveBeenCalled();
});

it('con la passphrase sbagliata il ripristino non cambia nulla e lo dice', async () => {
  await alternaAllenamento('muay_thai', '2026-10-29');
  await render(<SezioneBackup />);
  await scriviPassphrase('vento del nord');
  await fireEvent.press(screen.getByRole('button', { name: 'Esporta backup' }));
  await screen.findByText('Backup salvato.');
  leggi.mockResolvedValue(salva.mock.calls[0][0]);
  await alternaAllenamento('sparring', '2026-10-30');
  const attuali = await esportaDati();

  await scriviPassphrase('vento del sud');
  await fireEvent.press(screen.getByRole('button', { name: 'Ripristina backup' }));

  expect(await screen.findByText('Passphrase errata o file danneggiato.')).toBeOnTheScreen();
  expect(await esportaDati()).toEqual(attuali);
}, 30000);

it('ripristina i dati con la passphrase giusta', async () => {
  await alternaAllenamento('muay_thai', '2026-10-29');
  const prima = await esportaDati();
  await render(<SezioneBackup />);
  await scriviPassphrase('vento del nord');
  await fireEvent.press(screen.getByRole('button', { name: 'Esporta backup' }));
  await screen.findByText('Backup salvato.');
  leggi.mockResolvedValue(salva.mock.calls[0][0]);
  svuota();

  await scriviPassphrase('vento del nord');
  await fireEvent.press(screen.getByRole('button', { name: 'Ripristina backup' }));

  expect(await screen.findByText('Dati ripristinati.')).toBeOnTheScreen();
  expect(await esportaDati()).toEqual(prima);
}, 30000);
