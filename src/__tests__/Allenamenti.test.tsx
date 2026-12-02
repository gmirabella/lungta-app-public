import { fireEvent, render, screen } from '@testing-library/react-native';
import { Allenamenti } from '../ui/Allenamenti';
import { alternaAllenamento, allenamentiDelGiorno } from '../lib/allenamenti';

jest.mock('../lib/allenamenti', () => ({
  ALLENAMENTI: jest.requireActual('../lib/allenamenti').ALLENAMENTI,
  alternaAllenamento: jest.fn(),
  allenamentiDelGiorno: jest.fn()
}));

beforeEach(() => {
  jest.clearAllMocks();
  (allenamentiDelGiorno as jest.Mock).mockResolvedValue([]);
});

it('mostra Muay Thai e Sparring, non selezionati se oggi non ci sono allenamenti', async () => {
  await render(<Allenamenti giorno="2026-10-29" />);
  expect(await screen.findByRole('button', { name: 'Muay Thai', selected: false })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sparring', selected: false })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Yoga in studio', selected: false })).toBeOnTheScreen();
  expect(allenamentiDelGiorno).toHaveBeenCalledWith('2026-10-29');
});

it('mostra selezionato l\'allenamento già registrato oggi', async () => {
  (allenamentiDelGiorno as jest.Mock).mockResolvedValue(['sparring']);
  await render(<Allenamenti giorno="2026-10-29" />);
  expect(await screen.findByRole('button', { name: 'Sparring', selected: true })).toBeOnTheScreen();
});

it('un tocco registra l\'allenamento di oggi, un secondo lo annulla', async () => {
  (alternaAllenamento as jest.Mock).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await render(<Allenamenti giorno="2026-10-29" />);
  const bottone = await screen.findByRole('button', { name: 'Muay Thai' });

  await fireEvent.press(bottone);
  expect(alternaAllenamento).toHaveBeenLastCalledWith('muay_thai', '2026-10-29');
  expect(await screen.findByRole('button', { name: 'Muay Thai', selected: true })).toBeOnTheScreen();

  await fireEvent.press(bottone);
  expect(await screen.findByRole('button', { name: 'Muay Thai', selected: false })).toBeOnTheScreen();
});
