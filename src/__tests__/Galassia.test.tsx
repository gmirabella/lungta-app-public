import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FrequencySetter } from '../ui/FrequencySetter';
import { useFocusEffect } from 'expo-router';
import { etichetteApprovate } from '../lib/consiglio';
import { VOCI_KB } from '../lib/consiglioDelGiorno';
import { AppState } from 'react-native';
import { avviaSfera } from '../ui/sintonia/motoreSfera';
import { scenaSfera } from '../ui/sintonia/sfera';

function contesto() {
  const metodi = new Map<PropertyKey, jest.Mock>();
  return new Proxy({ drawingBufferWidth: 780, drawingBufferHeight: 512 }, {
    get(bersaglio, chiave) {
      if (chiave in bersaglio) return bersaglio[chiave as keyof typeof bersaglio];
      if (typeof chiave === 'string' && /^[A-Z0-9_]+$/.test(chiave)) return 1;
      if (!metodi.has(chiave)) metodi.set(chiave, jest.fn(() => ({})));
      return metodi.get(chiave);
    }
  });
}

jest.mock('expo-gl', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    GLView: (props: { style?: object; onContextCreate: (gl: unknown) => void }) =>
      React.createElement(View, { testID: 'galassia-gl', ...props })
  };
});

it('presenta le tredici emozioni definitive senza offrire dubbio e orgoglio', async () => {
  const stati = etichetteApprovate(VOCI_KB).stati;
  await render(<FrequencySetter stati={stati} zone={[]} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
  for (const nome of ['Felicità', 'Stanchezza', 'Tristezza']) expect(screen.getByRole('button', { name: nome })).toBeOnTheScreen();
  for (const nome of ['Dubbio', 'Orgoglio']) expect(screen.queryByRole('button', { name: nome })).toBeNull();
  expect(stati).toHaveLength(13);
});

it('mostra la scena con GLView nativa e non usa una WebView', async () => {
  const stati = [{ id: 'stato-ansia', nome: 'Ansia' }];
  await render(<FrequencySetter stati={stati} zone={[]} scelte={{ stati, zone: [] }}
    onAlterna={jest.fn()} onConferma={jest.fn()} />);

  expect(screen.getByTestId('galassia-gl', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.queryByTestId('webview')).toBeNull();
});

it('ricrea la superficie nativa quando Oggi perde e ritrova il focus', async () => {
  let entra: (() => void | (() => void)) | undefined;
  let esci: (() => void) | undefined;
  const focus = jest.mocked(useFocusEffect);
  focus.mockImplementation(callback => { entra = callback; });
  try {
    await render(<FrequencySetter stati={[]} zone={[]} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
    await act(async () => { const pulizia = entra?.(); if (typeof pulizia === 'function') esci = pulizia; });
    expect(screen.getByTestId('galassia-gl', { includeHiddenElements: true })).toBeOnTheScreen();
    await act(async () => { esci?.(); });
    expect(screen.queryByTestId('galassia-gl', { includeHiddenElements: true })).toBeNull();
    await act(async () => { entra?.(); });
    expect(screen.getByTestId('galassia-gl', { includeHiddenElements: true })).toBeOnTheScreen();
  } finally { focus.mockReset(); }
});

it('presenta la galassia sul nuovo contesto e rilascia quello precedente', async () => {
  const statoApp = AppState.currentState;
  AppState.currentState = 'active';
  const coda: FrameRequestCallback[] = [];
  const frame = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => { coda.push(callback); return coda.length; });
  const primo = contesto(), secondo = contesto();
  try {
    await render(<FrequencySetter stati={[]} zone={[]} scelte={{ stati: [], zone: [] }} onAlterna={jest.fn()} onConferma={jest.fn()} />);
    const superficie = screen.getByTestId('galassia-gl', { includeHiddenElements: true });
    const contenitore = superficie.parent;
    if (!contenitore) throw new Error('Contenitore della galassia assente');
    await fireEvent(contenitore, 'layout', { nativeEvent: { layout: { width: 390, height: 256 } } });
    await act(async () => { superficie.props.onContextCreate(primo); });
    await act(async () => { coda.splice(0).forEach(callback => callback(performance.now())); });
    await act(async () => { superficie.props.onContextCreate(secondo); });
    await act(async () => { coda.splice(0).forEach(callback => callback(performance.now())); });
    expect(Reflect.get(secondo, 'endFrameEXP')).toHaveBeenCalled();
    expect(Reflect.get(secondo, 'drawElementsInstanced')).toHaveBeenCalled();
    expect(Reflect.get(primo, 'deleteProgram')).toHaveBeenCalledTimes(1);
  } finally { frame.mockRestore(); AppState.currentState = statoApp; }
});

it.each(['pausa', 'ridotto', 'sospesa'] as const)('la sfera interrompe i fotogrammi con %s e riprende senza perdere lo stato', opzione => {
  const gl = contesto();
  const coda: ((tempo: number) => void)[] = [];
  let istante = 0;
  const motore = avviaSfera(gl as never, { larghezza: 390, altezza: 256 }, scenaSfera(['stato-ansia']), { pausa: false, ridotto: false, sospesa: false }, {
    adesso: () => istante, fotogramma: callback => { coda.push(callback); }
  });
  expect(motore).not.toBeNull();
  if (!motore) return;
  istante += 50;
  coda.splice(0).forEach(callback => callback(istante));
  motore.opzioni({ [opzione]: true });
  const disegni = (Reflect.get(gl, 'endFrameEXP') as jest.Mock).mock.calls.length;
  istante += 30000;
  coda.splice(0).forEach(callback => callback(istante));
  expect(coda).toHaveLength(0);
  expect(Reflect.get(gl, 'endFrameEXP')).toHaveBeenCalledTimes(disegni);
  motore.imposta(scenaSfera(['stato-serenita']));
  expect(coda).toHaveLength(0);
  motore.opzioni({ [opzione]: false });
  expect(coda).toHaveLength(1);
  motore.ferma();
  motore.ferma();
  coda.splice(0).forEach(callback => callback(istante));
  expect(coda).toHaveLength(0);
  expect(Reflect.get(gl, 'deleteProgram')).toHaveBeenCalledTimes(1);
});