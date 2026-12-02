jest.mock('expo', () => ({ isRunningInExpoGo: () => true }));

import { createAudioPlayer } from 'expo-audio';
import { apriSessioneSonora, dipendenzeExpo } from '../lib/suono';

it('in Expo Go suona la campana senza attivare il servizio lock screen assente nel client', () => {
  jest.clearAllMocks();
  const sessione = apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: () => false, alScadere: () => {} }, dipendenzeExpo);
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
  const lettore = jest.mocked(createAudioPlayer).mock.results[0].value;
  expect(lettore.play).toHaveBeenCalledTimes(1);
  expect(lettore.setActiveForLockScreen).not.toHaveBeenCalled();
  sessione.chiudi();
  expect(lettore.remove).toHaveBeenCalledTimes(1);
});
