import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { Pratica } from '../schermate/Pratica';
import * as sessioni from '../lib/sessioni';
import * as preset from '../lib/preset';

jest.mock('../lib/sessioni', () => ({
  salvaSessione: jest.fn(),
  annotaSessione: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../lib/preset', () => ({
  elencaPreset: jest.fn(),
  semeSeVuota: jest.fn().mockResolvedValue(undefined),
  creaPreset: jest.fn().mockResolvedValue('nuovo'),
  aggiornaPreset: jest.fn().mockResolvedValue(undefined),
  cancellaPreset: jest.fn().mockResolvedValue(undefined)
}));

const corto = { id: 'p1', nome: 'Autoguarigione II · corto', durataSec: 900, campana: true, famiglia: 'autoguarigione' as const };
const pioggia = { id: 'p2', nome: 'Pioggia', durataSec: 600, campana: false, famiglia: 'timer' as const };

let adesso = 0;
const ora = () => adesso;

async function passano(sec: number) {
  adesso += sec * 1000;
  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  adesso = Date.UTC(2026, 9, 29, 7, 0, 0);
  (sessioni.salvaSessione as jest.Mock).mockResolvedValue('s1');
  (preset.elencaPreset as jest.Mock).mockResolvedValue([corto, pioggia]);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('mostra YouTube incorporato durante la sessione, senza aprire l’app esterna né fermare il timer', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const link = 'https://www.youtube.com/watch?v=6lHKdnE729c';
  await render(<Pratica ora={ora} preset={{ id: 'q', nome: 'Qigong', durataSec: 600, campana: true, link }} />);
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByTestId('webview').props.source.html).toContain("videoId: '6lHKdnE729c'");
  expect(screen.queryByRole('button', { name: 'Apri YouTube' })).toBeNull();
  expect(open).not.toHaveBeenCalled();
  await passano(125);
  expect(screen.getByLabelText('Tempo restante, 7:55')).toBeOnTheScreen();
  expect(screen.queryByText('In pausa')).toBeNull();
  expect(sessioni.salvaSessione).not.toHaveBeenCalled();
});

it('propone solo Timer e permette di salvare un link YouTube nel preset senza perdere un audio mantra associato', async () => {
  await render(<Pratica ora={ora} preset={{ ...corto, mediaId: 'mantra-caricato', modalita: 'video' }} />);
  expect(screen.queryByText('Timer e sottofondi')).toBeNull();
  await fireEvent.press(screen.getByText('Modifica preset'));
  await fireEvent.changeText(screen.getByLabelText('link esterno del preset'), 'https://youtu.be/6P06fAxg1YE');
  await fireEvent.press(screen.getByText('Salva'));
  expect(preset.aggiornaPreset).toHaveBeenCalledWith('p1', expect.objectContaining({
    modalita: 'timer', mediaId: 'mantra-caricato', link: 'https://youtu.be/6P06fAxg1YE'
  }));
});

it('per le Madri NgalSo offre un timer personale con il video completo incorporato', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Cinque Grandi Madri · YouTube' }));
  expect(preset.creaPreset).toHaveBeenCalledWith(expect.objectContaining({
    praticaId: 'cinque-grandi-madri-riferimenti', modalita: 'timer',
    link: 'https://www.youtube.com/watch?v=W7laF0um7ZE'
  }));
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByTestId('webview').props.source.html).toContain("videoId: 'W7laF0um7ZE'");
  expect(screen.queryByLabelText(/Esercizio 1 di/)).toBeNull();
});

it('avvisa quando una durata libera sostituisce la sequenza breve con il solo timer', async () => {
  await render(<Pratica ora={ora} preset={{ id: 'y', nome: 'Yoga', praticaId: 'mattino-yoga', durataSec: 600, campana: true }} />);
  await fireEvent.press(screen.getByLabelText('un minuto in più'));
  expect(screen.getByText('Con questa durata usi solo il timer. Scegli 10 o 15 minuti per seguire gli esercizi.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByLabelText('Tempo restante, 11:00')).toBeOnTheScreen();
  expect(screen.queryByLabelText(/Esercizio 1 di/)).toBeNull();
});

it('offre sei sessioni del mattino anche a chi ha già preset, con sequenza e durata prima di iniziare', async () => {
  await render(<Pratica ora={ora} />);
  for (const nome of ['Yoga', 'Qigong', 'Kum Nye']) {
    for (const minuti of [10, 15]) {
      expect(await screen.findByRole('button', { name: `${nome} · ${minuti} min` })).toBeOnTheScreen();
    }
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Yoga · 15 min' }));
  expect(await screen.findByLabelText('15 minuti')).toBeOnTheScreen();
  expect(screen.getByText('Tadasana · 2:00')).toBeOnTheScreen();
  expect(screen.getByText('Shavasana · 6:00')).toBeOnTheScreen();
  expect(preset.creaPreset).toHaveBeenCalledWith(expect.objectContaining({ praticaId: 'mattino-yoga', durataSec: 900 }));
});

it('guida gli esercizi sul tempo effettivo e conserva il passo durante la pausa', async () => {
  await render(<Pratica ora={ora} preset={{ id: 'mattino', nome: 'Yoga · 10 min', praticaId: 'mattino-yoga', durataSec: 600, campana: true }} />);
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByLabelText('Esercizio 1 di 7: Arrivare in piedi')).toBeOnTheScreen();
  await passano(60);
  expect(screen.getByLabelText('Esercizio 2 di 7: Mobilità del collo')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Pausa'));
  await passano(90);
  expect(screen.getByLabelText('Esercizio 2 di 7: Mobilità del collo')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Ripresa'));
  await passano(60);
  expect(screen.getByLabelText('Esercizio 3 di 7: Tadasana')).toBeOnTheScreen();
  expect(screen.getByLabelText('Tempo esercizio restante, 2:00')).toBeOnTheScreen();
  await passano(480);
  expect(screen.getByText('Altra sessione')).toBeOnTheScreen();
});

it('registra una sequenza del corpo con il tipo e la pratica corretti nel Percorso', async () => {
  await render(<Pratica ora={ora} preset={{ id: 'qigong', nome: 'Qigong · 10 min', praticaId: 'mattino-baduanjin', durataSec: 600, campana: true }} />);
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(130);
  await fireEvent.press(screen.getByText('Fine'));
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.anything(), {
    tipo: 'esercizio_corpo', praticaId: 'mattino-baduanjin', presetId: 'qigong', nome: 'Qigong · 10 min', emozioniPrima: []
  });
});

it('aperta da un preset parte dalla sua durata, che resta modificabile, e salva il preset nella sessione', async () => {
  await render(<Pratica ora={ora} preset={corto} />);
  expect(screen.getByLabelText('15 minuti')).toBeOnTheScreen();
  expect(screen.getByLabelText('preset scelto: Autoguarigione II · corto')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('un minuto in più'));
  expect(screen.getByLabelText('16 minuti')).toBeOnTheScreen();

  await fireEvent.press(screen.getByText('Inizio'));
  await passano(130);
  await fireEvent.press(screen.getByText('Fine'));
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.objectContaining({ durataSec: 960 }), {
    tipo: 'meditazione',
    presetId: 'p1',
    nome: 'Autoguarigione II · corto',
    emozioniPrima: []
  });
});

it('mostra i preset raggruppati per famiglia; un tocco ne prende nome e durata', async () => {
  await render(<Pratica ora={ora} />);
  expect(await screen.findByText('Autoguarigione')).toBeOnTheScreen();
  expect(screen.getByText('Timer')).toBeOnTheScreen();

  await fireEvent.press(screen.getByText('Pioggia'));
  expect(screen.getByLabelText('10 minuti')).toBeOnTheScreen();
  expect(screen.getByLabelText('preset scelto: Pioggia')).toBeOnTheScreen();
});

it('crea un preset con nome, durata attuale, campana e famiglia', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByLabelText('30 min'));
  await fireEvent.press(screen.getByText('Nuovo preset'));
  await fireEvent.changeText(screen.getByLabelText('nome del preset'), 'Respiro lento');
  await fireEvent.press(screen.getByText('Respiro'));
  await fireEvent.press(screen.getByText('campana'));
  await fireEvent.press(screen.getByText('Salva'));
  expect(preset.creaPreset).toHaveBeenCalledWith({ nome: 'Respiro lento', durataSec: 1800, campana: false, famiglia: 'respiro', modalita: 'timer' });
  expect(preset.elencaPreset).toHaveBeenCalledTimes(2);
});

it('modifica il preset scelto mantenendo gli altri suoi campi', async () => {
  await render(<Pratica ora={ora} preset={corto} />);
  await fireEvent.press(screen.getByText('Modifica preset'));
  expect(screen.getByLabelText('nome del preset')).toHaveDisplayValue('Autoguarigione II · corto');
  await fireEvent.changeText(screen.getByLabelText('nome del preset'), 'Autoguarigione breve');
  await fireEvent.press(screen.getByText('Salva'));
  expect(preset.aggiornaPreset).toHaveBeenCalledWith('p1', {
    nome: 'Autoguarigione breve',
    durataSec: 900,
    campana: true,
    famiglia: 'autoguarigione',
    modalita: 'timer'
  });
  expect(screen.getByLabelText('preset scelto: Autoguarigione breve')).toBeOnTheScreen();
});

it('cancella il preset scelto', async () => {
  await render(<Pratica ora={ora} preset={corto} />);
  await fireEvent.press(screen.getByText('Modifica preset'));
  await fireEvent.press(screen.getByText('Elimina'));
  expect(preset.cancellaPreset).toHaveBeenCalledWith('p1');
  expect(screen.queryByLabelText('preset scelto: Autoguarigione II · corto')).toBeNull();
});
