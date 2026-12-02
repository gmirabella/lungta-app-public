import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import { Oggi } from '../schermate/Oggi';
import { momentoDelCiclo } from '../lib/ciclo';

jest.mock('../lib/db', () => ({
  initDB: jest.fn().mockResolvedValue(undefined),
  leggiConsiglio: jest.fn().mockResolvedValue({ data: '2026-10-29', testo: 'Dalla cache.', praticaIds: [] }),
  salvaConsiglio: jest.fn()
}));
jest.mock('../lib/ciclo', () => ({ momentoDelCiclo: jest.fn() }));
jest.mock('../lib/preset', () => ({
  presetRecenti: jest.fn().mockResolvedValue([])
}));
jest.mock('../lib/allenamenti', () => ({
  ALLENAMENTI: jest.requireActual('../lib/allenamenti').ALLENAMENTI,
  alternaAllenamento: jest.fn(),
  allenamentiDelGiorno: jest.fn().mockResolvedValue([])
}));

const adesso = new Date(2026, 9, 29, 9);

it('mostra la qualità del momento nel saluto', async () => {
  (momentoDelCiclo as jest.Mock).mockResolvedValue('tempo di raccoglimento');
  await render(<Oggi adesso={adesso} />);
  expect(await screen.findByText('tempo di raccoglimento')).toBeOnTheScreen();
});

it('senza qualità disponibile non aggiunge nessuna riga', async () => {
  (momentoDelCiclo as jest.Mock).mockResolvedValue(null);
  await render(<Oggi adesso={adesso} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Conferma la sintonia' })).toBeEnabled());
  expect(screen.queryByTestId('qualita-ciclo')).toBeNull();
});

it('apre le Impostazioni dal link in alto', async () => {
  const push = jest.fn();
  (useRouter as jest.Mock).mockReturnValue({ push });
  (momentoDelCiclo as jest.Mock).mockResolvedValue(null);
  await render(<Oggi adesso={adesso} />);
  await fireEvent.press(screen.getByLabelText('Impostazioni'));
  expect(push).toHaveBeenCalledWith('/impostazioni');
});
