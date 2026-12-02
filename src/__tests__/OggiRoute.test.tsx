import { act, render } from '@testing-library/react-native';
import { useFocusEffect } from 'expo-router';
import OggiRoute from '../../app/(tabs)/index';
import { Oggi } from '../schermate/Oggi';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../schermate/Oggi', () => ({ Oggi: jest.fn(() => null) }));

it('ricalcola adesso quando la tab Oggi torna in primo piano', async () => {
  const alFocus: (() => void)[] = [];
  (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => alFocus.push(cb));
  jest.useFakeTimers({ now: new Date(2026, 10, 1, 23, 50) });
  await render(<OggiRoute />);
  expect(((Oggi as unknown as jest.Mock).mock.lastCall[0].adesso as Date).getDate()).toBe(1);

  jest.setSystemTime(new Date(2026, 10, 2, 0, 10));
  await act(async () => alFocus[alFocus.length - 1]());
  expect(((Oggi as unknown as jest.Mock).mock.lastCall[0].adesso as Date).getDate()).toBe(2);
  jest.useRealTimers();
});
