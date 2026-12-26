jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Pratica } from '../schermate/Pratica';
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
