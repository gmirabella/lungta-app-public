import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FrequencySetter } from '@/ui/FrequencySetter';
import type { Etichetta } from '@/lib/consiglio';
import { etichetteApprovate } from '../lib/consiglio';
import { VOCI_KB } from '../lib/consiglioDelGiorno';

const mockSuperficie = jest.fn(() => null);
jest.mock('expo-gl', () => ({ GLView: () => mockSuperficie() }), { virtual: true });

const stati = [{ id: 'calma', nome: 'Calma' }, { id: 'agitazione', nome: 'Agitazione' }];
const zone = [{ id: 'petto', nome: 'Petto' }, { id: 'testa', nome: 'Testa' }];

it('esplora senza selezionare, combina più sensazioni e zone, poi conferma una volta', async () => {
  const alterna = jest.fn();
  const conferma = jest.fn();
  function Esempio() {
    const [scelte, setScelte] = useState<{ stati: Etichetta[]; zone: Etichetta[] }>({ stati: [], zone: [] });
    return <FrequencySetter stati={stati} zone={zone} scelte={scelte}
      onAlterna={(tipo, e) => {
        alterna(tipo, e);
        setScelte(s => ({ ...s, [tipo]: s[tipo].some(x => x.id === e.id) ? s[tipo].filter(x => x.id !== e.id) : [...s[tipo], e] }));
      }} onConferma={() => conferma(scelte)} />;
  }
  await render(<Esempio />);
  await fireEvent.scroll(screen.getByTestId('sensazioni'), { nativeEvent: { contentOffset: { x: 100, y: 0 } } });
  expect(alterna).not.toHaveBeenCalled();
  expect(conferma).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Calma' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Agitazione' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Petto' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Testa' }));
  expect(screen.getByRole('button', { name: 'Calma' })).toBeSelected();
  expect(screen.getByRole('button', { name: 'Agitazione' })).toBeSelected();
  expect(screen.getByRole('button', { name: 'Petto' })).toBeSelected();
  expect(screen.getByRole('button', { name: 'Testa' })).toBeSelected();
  expect(conferma).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
  expect(conferma).toHaveBeenCalledTimes(1);
  expect(conferma).toHaveBeenCalledWith({ stati, zone });
  await fireEvent.press(screen.getByRole('button', { name: 'Calma' }));
  expect(screen.getByRole('button', { name: 'Calma' })).not.toBeSelected();
  expect(screen.getAllByRole('button', { name: 'Calma' })).toHaveLength(1);
});

it('durante la richiesta blocca soltanto la conferma e mantiene accessibili le scelte', async () => {
  const onAlterna = jest.fn();
  const onConferma = jest.fn();
  const props = { stati, zone, scelte: { stati: [stati[0]], zone: [] }, onAlterna, onConferma };
  const vista = await render(<FrequencySetter {...props} pendente />);
  const pulsante = screen.getByRole('button', { name: 'Conferma la sintonia' });
  expect(pulsante).toBeDisabled();
  expect(pulsante).toHaveProp('accessibilityState', { disabled: true, busy: true });
  await fireEvent.press(pulsante);
  expect(onConferma).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Agitazione' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Calma' }));
  expect(onAlterna).toHaveBeenNthCalledWith(1, 'stati', stati[1]);
  expect(onAlterna).toHaveBeenNthCalledWith(2, 'stati', stati[0]);
  await vista.rerender(<FrequencySetter {...props} confermata />);
  expect(screen.getByText('Sintonia confermata')).toBeOnTheScreen();
  await vista.rerender(<FrequencySetter {...props} confermata modificata />);
  expect(screen.getByText('Sintonia da confermare')).toBeOnTheScreen();
});

it('mostra solo le scelte sotto il titolo, senza un campo illustrato separato', async () => {
  await render(<FrequencySetter stati={stati} zone={zone} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
  expect(screen.queryByTestId('sintonia-compatta', { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByText('Lo scorrimento esplora, il tocco sceglie.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Calma' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Petto' })).toBeOnTheScreen();
  expect(mockSuperficie).not.toHaveBeenCalled();
});

it('non inventa opzioni quando una famiglia di etichette non è disponibile', async () => {
  await render(<FrequencySetter stati={stati} zone={[]} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
  expect(screen.queryByText('Dove lo sento')).toBeNull();
  expect(screen.getByRole('button', { name: 'Calma' })).not.toBeSelected();
  expect(screen.getAllByRole('button', { name: 'Conferma la sintonia' })).toHaveLength(1);
});

it('mantiene selezionabili anche le nuove sensazioni del catalogo', async () => {
  const emozioni = ['serenita', 'gratitudine', 'paura', 'dubbio', 'nuova-sensazione']
    .map(id => ({ id: `stato-${id}`, nome: id }));
  await render(<FrequencySetter stati={emozioni} zone={[]} scelte={{ stati: emozioni, zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Conferma la sintonia' })).toBeEnabled();
  for (const e of emozioni) expect(screen.getByRole('button', { name: e.nome })).toBeSelected();
});

// Il catalogo resta identico anche senza la visualizzazione 3D.
it('mantiene le tredici emozioni del catalogo', async () => {
  const stati = etichetteApprovate(VOCI_KB).stati;
  await render(<FrequencySetter stati={stati} zone={[]} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
  for (const nome of ['Felicità', 'Stanchezza', 'Tristezza']) expect(screen.getByRole('button', { name: nome })).toBeOnTheScreen();
  for (const nome of ['Dubbio', 'Orgoglio']) expect(screen.queryByRole('button', { name: nome })).toBeNull();
  expect(stati).toHaveLength(13);
});
