jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Pratica } from '../schermate/Pratica';
import { Impostazioni } from '../schermate/Impostazioni';
import { svuota } from '../test/sqliteFinto';

beforeEach(() => svuota());
afterEach(() => jest.restoreAllMocks());

it('adatta la scelta al formato quasi quadrato e tiene Pausa e Fine fuori dallo scorrimento', async () => {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 400, height: 444, scale: 2.7, fontScale: 1 });
  await render(<Pratica />);
  expect(screen.getByLabelText('15 minuti')).toHaveStyle({ fontSize: 80 });
  await fireEvent.press(screen.getByRole('button', { name: 'Inizio' }));
  const comandi = screen.getByTestId('comandi-fissi');
  expect(within(comandi).getByRole('button', { name: 'Pausa' })).toBeOnTheScreen();
  expect(within(comandi).getByRole('button', { name: 'Fine' })).toBeOnTheScreen();
  const scroll = screen.getByTestId('contenuto-organico');
  expect(within(scroll).queryByRole('button', { name: 'Pausa' })).toBeNull();
});

it('mantiene comodi i controlli delle impostazioni e modifica i campi dentro la pagina', async () => {
  jest.spyOn(require('react-native'), 'useWindowDimensions').mockReturnValue({ width: 360, height: 400, scale: 3, fontScale: 1.3 });
  await render(<Impostazioni oggi={new Date(2026, 9, 29, 12)} />);
  const aumenta = await screen.findByRole('button', { name: 'Durata del ciclo, un giorno in più' });
  expect(aumenta).toHaveStyle({ minHeight: 44, minWidth: 44 });
  expect(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)')).toHaveProp('disableFullscreenUI', true);
});
