import { Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pratica } from '../schermate/Pratica';
import * as sessioni from '../lib/sessioni';
import * as preset from '../lib/preset';
import { effettivoSec, StatoTimer } from '../lib/timer';
import { suonoFinto } from '../test/suonoFinto';

jest.mock('../lib/sessioni', () => ({
  salvaSessione: jest.fn(),
  annotaSessione: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../lib/preset', () => ({
  elencaPreset: jest.fn().mockResolvedValue([]),
  semeSeVuota: jest.fn().mockResolvedValue(undefined)
}));

const base = { famiglia: 'autoguarigione' as const, campana: true, modalita: 'timer' as const };
const corto = { ...base, id: 'c', nome: 'Autoguarigione II · corto', durataSec: 900, link: 'https://www.youtube.com/watch?v=APUaYeRC8g8' };
const lungo = { ...base, id: 'l', nome: 'Autoguarigione II · lungo', durataSec: 1800, link: 'https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s' };
const tara = { ...base, id: 't', nome: 'Tara Verde · mantra', famiglia: 'tara' as const, durataSec: 600, link: 'https://www.youtube.com/watch?v=eBopONbgNpQ&list=RDeBopONbgNpQ&start_radio=1' };

let adesso = 0;
let suono: ReturnType<typeof suonoFinto>;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  adesso = Date.UTC(2026, 9, 29, 7, 0, 0);
  suono = suonoFinto();
  suono.dip.adesso = () => adesso;
  (sessioni.salvaSessione as jest.Mock).mockResolvedValue('s1');
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});

afterEach(() => {
  jest.useRealTimers();
});

const player = () => screen.getByTestId('webview').props;
const inietta = (jest.requireMock('react-native-webview') as { injectJavaScript: jest.Mock }).injectJavaScript;
const invia = (m: object) => player().onMessage({ nativeEvent: { data: JSON.stringify(m) } });
const STATO = { playing: 1, paused: 2 } as const;

async function avvia(p: typeof corto | typeof tara) {
  await render(<Pratica ora={() => adesso} preset={p} suono={suono.dip} />);
  await fireEvent.press(screen.getByText('Inizio'));
}

it('un preset con un link YouTube lo riproduce incorporato in Pratica e il timer parte insieme', async () => {
  await avvia(tara);

  expect(player().source.html).toContain("videoId: 'eBopONbgNpQ'");
  await act(async () => invia({ tipo: 'pronto' }));
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('playVideo()');
  expect(screen.getByText('Pausa')).toBeOnTheScreen();
  expect(Linking.openURL).not.toHaveBeenCalled();
});

it('la campana suona accanto al video senza togliergli il fuoco audio, e senza controllo di sistema', async () => {
  await avvia(corto);

  expect(suono.campane()).toHaveLength(1);
  expect(suono.modi[0]).toMatchObject({ interruptionMode: 'mixWithOthers' });
  expect(suono.lettori.every(l => l.schermoBloccato === null)).toBe(true);
});

it('la pausa del timer mette in pausa il video, la ripresa lo riavvia', async () => {
  await avvia(corto);
  await act(async () => invia({ tipo: 'pronto' }));
  await fireEvent.press(screen.getByText('Pausa'));
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('pauseVideo()');
  await fireEvent.press(screen.getByText('Ripresa'));
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('playVideo()');
});

it('la pausa toccata sul video mette in pausa il timer, il play lo riprende', async () => {
  await avvia(corto);
  await act(async () => invia({ tipo: 'stato', valore: STATO.paused }));
  expect(screen.getByText('In pausa')).toBeOnTheScreen();
  await act(async () => invia({ tipo: 'stato', valore: STATO.playing }));
  expect(screen.queryByText('In pausa')).toBeNull();
});

it('dopo 20 minuti di video la sessione salvata dura 20 minuti, dai timestamp', async () => {
  await avvia(lungo);
  adesso += 20 * 60_000;
  await fireEvent.press(screen.getByText('Fine'));

  const salvata = (sessioni.salvaSessione as jest.Mock).mock.calls[0][0] as StatoTimer;
  expect(effettivoSec(salvata, salvata.fine!)).toBe(1200);
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ presetId: 'l' }));
});

it('un link YouTube senza un video riconoscibile resta il collegamento esterno', async () => {
  await avvia({ ...tara, link: 'https://www.youtube.com/watch?list=RDeBopONbgNpQ' });

  expect(screen.queryByTestId('webview')).toBeNull();
  expect(screen.getByText('Apri YouTube')).toBeOnTheScreen();
  expect(screen.getByText('Pausa')).toBeOnTheScreen();
});

it('un link esterno che non è YouTube resta un collegamento da aprire fuori, come prima', async () => {
  await avvia({ ...tara, link: 'https://example.com/pratica' });
  expect(screen.queryByTestId('webview')).toBeNull();
  expect(screen.getByText('Apri link esterno')).toBeOnTheScreen();
});

it('con il video incorporato non c’è più il pulsante per aprire YouTube fuori', async () => {
  await avvia(tara);
  expect(screen.queryByText('Apri YouTube')).toBeNull();
});

it('lo storico ricorda il nome del preset', async () => {
  await avvia(lungo);
  adesso += 130_000;
  await fireEvent.press(screen.getByText('Fine'));
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ presetId: 'l', nome: 'Autoguarigione II · lungo' }));
});

it('nell’Autoguarigione si sceglie subito tra corta e lunga', async () => {
  (preset.elencaPreset as jest.Mock).mockResolvedValue([corto, lungo, tara]);
  await render(<Pratica ora={() => adesso} preset={corto} suono={suono.dip} />);

  expect(await screen.findByRole('button', { name: 'Autoguarigione corta' })).toHaveProp('accessibilityState', { selected: true });
  await fireEvent.press(screen.getByRole('button', { name: 'Autoguarigione lunga' }));
  expect(screen.getByLabelText('preset scelto: Autoguarigione II · lungo')).toBeOnTheScreen();
  expect(screen.getByLabelText('30 minuti')).toBeOnTheScreen();
});

it('fuori dall’Autoguarigione la scelta tra corta e lunga non compare', async () => {
  (preset.elencaPreset as jest.Mock).mockResolvedValue([corto, lungo, tara]);
  await render(<Pratica ora={() => adesso} preset={tara} suono={suono.dip} />);
  expect(screen.queryByRole('button', { name: 'Autoguarigione lunga' })).toBeNull();
});

it('il player usa l’origine dell’app, non youtube.com né un host di terzi', async () => {
  await avvia(corto);
  expect(player().source.baseUrl).toBe('https://com.example.lungta');
});

it('se YouTube rifiuta il video lo dice e il timer continua', async () => {
  await avvia(corto);
  await act(async () => invia({ tipo: 'errore', codice: 153 }));

  expect(screen.getByText('video non disponibile (153)')).toBeOnTheScreen();
  expect(screen.queryByTestId('webview')).toBeNull();
  expect(screen.getByText('Pausa')).toBeOnTheScreen();
  expect(screen.queryByText('In pausa')).toBeNull();
});

it('se il video finisce prima del timer, il timer continua e non c’è nessun errore', async () => {
  await avvia(tara);
  await act(async () => invia({ tipo: 'stato', valore: 0 }));
  adesso += 5_000;
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });

  expect(screen.getByText('Pausa')).toBeOnTheScreen();
  expect(screen.queryByText('In pausa')).toBeNull();
  expect(screen.queryByText(/video non disponibile/)).toBeNull();
});

it('se il timer finisce prima del video, il video si ferma e suona la campana', async () => {
  await avvia(tara);
  await act(async () => invia({ tipo: 'pronto' }));
  adesso += 600_000;
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });

  expect(suono.campane()).toHaveLength(2);
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('pauseVideo()');
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ nome: 'Tara Verde · mantra' }));
});
