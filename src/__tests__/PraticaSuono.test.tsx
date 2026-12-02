import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pratica } from '../schermate/Pratica';
import * as sessioni from '../lib/sessioni';
import { suonoFinto } from '../test/suonoFinto';

jest.mock('../lib/sessioni', () => ({
  salvaSessione: jest.fn(),
  annotaSessione: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../lib/preset', () => ({
  elencaPreset: jest.fn().mockResolvedValue([]),
  semeSeVuota: jest.fn().mockResolvedValue(undefined)
}));

const pioggia = { id: 'p2', nome: '10 min · pioggia', durataSec: 600, campana: true };

let adesso = 0;
let suono: ReturnType<typeof suonoFinto>;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  adesso = Date.UTC(2026, 9, 29, 7, 0, 0);
  suono = suonoFinto();
  suono.dip.adesso = () => adesso;
  (sessioni.salvaSessione as jest.Mock).mockResolvedValue('s1');
});

afterEach(() => {
  jest.useRealTimers();
});

async function avviaConPreset() {
  await render(<Pratica ora={() => adesso} preset={pioggia} suono={suono.dip} />);
  await fireEvent.press(screen.getByText('Inizio'));
}

it('all’inizio suona la campana e il controllo di sistema mostra solo il nome del preset', async () => {
  await avviaConPreset();
  expect(suono.campane()).toHaveLength(1);
  expect(suono.sottofondo()?.schermoBloccato).toEqual({ attivo: true, metadati: { title: '10 min · pioggia' } });
});

it('a schermo bloccato, senza timer JS, l’aggiornamento del lettore chiude e salva la sessione', async () => {
  await avviaConPreset();
  adesso += 600_000;
  await act(async () => {
    suono.sottofondo()!.emetti({ playing: true });
  });
  expect(suono.campane()).toHaveLength(2);
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.objectContaining({ fine: adesso }), { tipo: 'meditazione', presetId: 'p2', nome: '10 min · pioggia', emozioniPrima: [] });
  expect(screen.getByRole('button', { name: 'Salva le emozioni' })).toBeOnTheScreen();
});

it('la pausa dal controllo di sistema mette in pausa il timer, il play lo riprende', async () => {
  await avviaConPreset();
  await act(async () => {
    suono.sottofondo()!.emetti({ playing: true });
    suono.sottofondo()!.emetti({ playing: false });
  });
  expect(screen.getByText('In pausa')).toBeOnTheScreen();
  await act(async () => {
    suono.sottofondo()!.emetti({ playing: true });
  });
  expect(screen.queryByText('In pausa')).toBeNull();
});

it('la pausa dell’app ferma anche il sottofondo', async () => {
  await avviaConPreset();
  await fireEvent.press(screen.getByText('Pausa'));
  expect(suono.sottofondo()!.fermato).toBe(1);
});

it('con Fine il controllo di sistema sparisce e non resta nulla acceso', async () => {
  await avviaConPreset();
  adesso += 130_000;
  await fireEvent.press(screen.getByText('Fine'));
  expect(suono.campane()).toHaveLength(1);
  expect(suono.lettori.every(l => l.rimosso && l.schermoBloccato === null)).toBe(true);
});

it('fuori da una sessione non si apre nessun lettore', async () => {
  await render(<Pratica ora={() => adesso} preset={pioggia} suono={suono.dip} />);
  expect(suono.lettori).toHaveLength(0);
});
