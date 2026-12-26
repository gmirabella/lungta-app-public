jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { fireEvent, render, screen } from '@testing-library/react-native';
import { Archivio } from '../schermate/Archivio';
import { svuota } from '../test/sqliteFinto';

beforeEach(() => svuota());

it('cerca offline senza accenti, apre con Invio e ritrova la ricerca tornando indietro', async () => {
  const rete = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  try {
    await render(<Archivio />);
    await fireEvent.changeText(screen.getByLabelText('Cerca nell’Archivio'), 'cinque grandi madri');
    expect(screen.getByRole('button', { name: 'Le Cinque Grandi Madri · riferimenti NgalSo' })).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Cerca nell’Archivio'), 'submitEditing', { nativeEvent: { text: 'cinque grandi madri' } });
    expect(screen.getByText(/Akash Devi/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.getByLabelText('Cerca nell’Archivio')).toHaveProp('value', 'cinque grandi madri');
    await fireEvent.changeText(screen.getByLabelText('Cerca nell’Archivio'), 'nadi sodhana');
    expect(screen.getByRole('button', { name: 'Nāḍī śodhana' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancella ricerca' }));
    expect(screen.getByTestId('griglia-famiglie')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Cerca nell’Archivio'), 'sitali');
    expect(screen.getByText('Nessuna scheda trovata. Prova con un altro nome o argomento.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Śītalī' })).toBeNull();
    expect(rete).not.toHaveBeenCalled();
  } finally { rete.mockRestore(); }
});
