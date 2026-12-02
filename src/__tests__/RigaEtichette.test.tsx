import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import type { Etichetta } from '../lib/consiglio';
import { RigaEtichette } from '../ui/RigaEtichette';

const voci = [{ id: 'a', nome: 'Alfa' }, { id: 'b', nome: 'Beta' }];

function Prova({ onScegli = jest.fn() }: { onScegli?: (e: Etichetta) => void }) {
  const [scelta, setScelta] = useState<Etichetta | undefined>();
  return (
    <RigaEtichette
      titolo="Come mi sento"
      voci={voci}
      scelta={scelta}
      onScegli={e => {
        onScegli(e);
        setScelta(s => (s?.id === e.id ? undefined : e));
      }}
    />
  );
}

it('da chiusa è una sola riga, senza le etichette', async () => {
  await render(<Prova />);
  expect(screen.getByRole('button', { name: 'Come mi sento' })).toHaveProp('accessibilityState', { expanded: false });
  expect(screen.queryByRole('button', { name: 'Alfa' })).toBeNull();
});

it('un tocco la apre sul posto con le etichette in una fila che scorre in orizzontale', async () => {
  await render(<Prova />);
  await fireEvent.press(screen.getByRole('button', { name: 'Come mi sento' }));
  expect(screen.getByRole('button', { name: 'Alfa' })).toBeOnTheScreen();
  expect(screen.getByTestId('fila-etichette')).toHaveProp('horizontal', true);
});

it('dopo la scelta si richiude e mostra l\'etichetta scelta nella stessa riga', async () => {
  const onScegli = jest.fn();
  await render(<Prova onScegli={onScegli} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Come mi sento' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Beta' }));
  expect(onScegli).toHaveBeenCalledWith({ id: 'b', nome: 'Beta' });
  expect(screen.queryByRole('button', { name: 'Alfa' })).toBeNull();
  expect(screen.getByText('Come mi sento · Beta')).toBeOnTheScreen();
});

it('riaprendo, l\'etichetta scelta è selezionata e un nuovo tocco la toglie', async () => {
  await render(<Prova />);
  await fireEvent.press(screen.getByRole('button', { name: 'Come mi sento' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Beta' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Come mi sento' }));
  expect(screen.getByRole('button', { name: 'Beta' })).toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'Beta' }));
  expect(screen.getByText('Come mi sento')).toBeOnTheScreen();
});
