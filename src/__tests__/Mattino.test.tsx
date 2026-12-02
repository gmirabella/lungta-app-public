jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Mattino } from '../ui/Mattino';
import { creaPreset, elencaPreset } from '../lib/preset';
import { svuota } from '../test/sqliteFinto';
import { PRESET_MATTINO, sequenzaMattino } from '../lib/mattino';

beforeEach(() => svuota());

// Integrità dei contenuti: anche cambiando una scheda, il timer deve coprire tutti i passi.
it.each(PRESET_MATTINO)('$nome copre esattamente la durata dichiarata senza passi vuoti', p => {
  const passi = sequenzaMattino(p);
  expect(passi.length).toBeGreaterThan(0);
  expect(passi.every(x => Number.isInteger(x.durataSec) && x.durataSec > 0 && x.nota.length > 0)).toBe(true);
  expect(passi.reduce((totale, x) => totale + x.durataSec, 0)).toBe(p.durataSec);
});

it('selezionare due volte le Madri riusa il preset con YouTube e preserva i preset personali', async () => {
  await creaPreset({ nome: 'Il mio timer', durataSec: 420, campana: false });
  const scelto = jest.fn();
  await render(<Mattino onScegli={scelto} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Cinque Grandi Madri · YouTube' }));
  await waitFor(() => expect(scelto).toHaveBeenCalledTimes(1));
  await fireEvent.press(screen.getByRole('button', { name: 'Cinque Grandi Madri · YouTube' }));
  await waitFor(() => expect(scelto).toHaveBeenCalledTimes(2));
  const salvati = await elencaPreset();
  expect(salvati).toHaveLength(2);
  expect(salvati.find(p => p.nome === 'Il mio timer')).toMatchObject({ durataSec: 420, campana: false });
  expect(scelto.mock.calls[1][0].id).toBe(scelto.mock.calls[0][0].id);
});
