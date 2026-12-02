import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import PraticaRoute from '../../app/(tabs)/pratica';
import { RipresaRapida } from '../ui/RipresaRapida';
import * as preset from '../lib/preset';

jest.mock('../lib/sessioni', () => ({ salvaSessione: jest.fn(), annotaSessione: jest.fn() }));

jest.mock('../lib/preset', () => ({
  presetRecenti: jest.fn(),
  leggiPreset: jest.fn(),
  elencaPreset: jest.fn().mockResolvedValue([]),
  semeSeVuota: jest.fn().mockResolvedValue(undefined)
}));

const corto = { id: 'p1', nome: 'Autoguarigione II · corto', durataSec: 900, campana: true, famiglia: 'autoguarigione' as const };

beforeEach(() => {
  jest.clearAllMocks();
  (preset.presetRecenti as jest.Mock).mockResolvedValue([corto]);
  (preset.leggiPreset as jest.Mock).mockResolvedValue(corto);
});

it('mostra i preset recenti e un tocco apre Pratica con quel preset', async () => {
  const push = jest.fn();
  (useRouter as jest.Mock).mockReturnValue({ push });
  await render(<RipresaRapida />);
  await fireEvent.press(await screen.findByText('Autoguarigione II · corto'));
  expect(push).toHaveBeenCalledWith({ pathname: '/pratica', params: { preset: 'p1' } });
});

it('senza preset non mostra nulla', async () => {
  (preset.presetRecenti as jest.Mock).mockResolvedValue([]);
  await render(<RipresaRapida />);
  expect(screen.queryByText('Ripresa rapida')).toBeNull();
});

it('Pratica aperta dalla ripresa rapida parte dalla durata del preset', async () => {
  (useLocalSearchParams as jest.Mock).mockReturnValue({ preset: 'p1' });
  await render(<PraticaRoute />);
  expect(await screen.findByLabelText('preset scelto: Autoguarigione II · corto')).toBeOnTheScreen();
  expect(screen.getByLabelText('15 minuti')).toBeOnTheScreen();
  expect(preset.leggiPreset).toHaveBeenCalledWith('p1');
});
