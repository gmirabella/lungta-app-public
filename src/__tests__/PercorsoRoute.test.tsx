import { act, render } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';
import PercorsoRoute from '../../app/(tabs)/percorso';
import { Percorso } from '../schermate/Percorso';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../schermate/Percorso', () => ({ Percorso: jest.fn(() => null) }));

it('ricalcola adesso quando la tab torna in primo piano', async () => {
  const alFocus: (() => void)[] = [];
  (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => alFocus.push(cb));
  jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 50) });
  await render(<PercorsoRoute />);
  const primo = (Percorso as unknown as jest.Mock).mock.lastCall[0].adesso as Date;
  expect(primo.getDate()).toBe(1);

  jest.setSystemTime(new Date(2026, 10, 2, 0, 10));
  await act(async () => alFocus[alFocus.length - 1]());
  const dopo = (Percorso as unknown as jest.Mock).mock.lastCall[0].adesso as Date;
  expect(dopo.getDate()).toBe(2);
  jest.useRealTimers();
});
