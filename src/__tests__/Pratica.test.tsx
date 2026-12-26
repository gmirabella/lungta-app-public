import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pratica } from '../schermate/Pratica';
import * as sessioni from '../lib/sessioni';

jest.mock('../lib/sessioni', () => ({
  salvaSessione: jest.fn(),
  annotaSessione: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../lib/preset', () => ({
  elencaPreset: jest.fn().mockResolvedValue([]),
  semeSeVuota: jest.fn().mockResolvedValue(undefined)
}));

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
});

afterEach(() => {
  jest.useRealTimers();
});

it('propone 10, 15 e 30 minuti e la durata si regola di un minuto', async () => {
  await render(<Pratica ora={ora} />);
  expect(screen.getByLabelText('10 min')).toBeOnTheScreen();
  expect(screen.getByLabelText('30 min')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('15 min'));
  await fireEvent.press(screen.getByLabelText('un minuto in più'));
  expect(screen.getByLabelText('16 minuti')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('un minuto in meno'));
  await fireEvent.press(screen.getByLabelText('un minuto in meno'));
  expect(screen.getByLabelText('14 minuti')).toBeOnTheScreen();
});

it('mostra il tempo restante e lo ferma durante la pausa', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(65);
  expect(screen.getByText('13:55')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Pausa'));
  await passano(40);
  expect(screen.getByText('13:55')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Ripresa'));
  await passano(5);
  expect(screen.getByText('13:50')).toBeOnTheScreen();
});

it('alla fine salva la sessione e propone nota ed emozioni facoltative', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(130);
  await fireEvent.press(screen.getByText('Fine'));
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(
    expect.objectContaining({ fine: adesso }),
    { tipo: 'meditazione', emozioniPrima: [] }
  );
  expect(screen.getByRole('button', { name: 'Salva le emozioni' })).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByPlaceholderText('Nota'), 'Nota di prova');
  await fireEvent(screen.getByPlaceholderText('Nota'), 'submitEditing');
  expect(sessioni.annotaSessione).toHaveBeenCalledWith('s1', { nota: 'Nota di prova' });
  await fireEvent.press(screen.getByRole('button', { name: 'Salta' }));
  expect(screen.getByText('Lo stato precedente resta invariato')).toBeOnTheScreen();
});

it('sotto i due minuti dice che la sessione non resta nel Percorso', async () => {
  (sessioni.salvaSessione as jest.Mock).mockResolvedValue(null);
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(30);
  await fireEvent.press(screen.getByText('Fine'));
  expect(screen.getByText('Meno di due minuti: questa sessione non resta nel Percorso.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Salva le emozioni' })).toBeNull();
});

it('allo scadere della durata la sessione finisce da sola', async () => {
  const alTermine = jest.fn();
  await render(<Pratica ora={ora} alTermine={alTermine} />);
  await fireEvent.press(screen.getByLabelText('10 min'));
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(600);
  expect(alTermine).toHaveBeenCalledTimes(1);
  expect(sessioni.salvaSessione).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Salva le emozioni' })).toBeOnTheScreen();
});

 it('il quadrante approvato parte dalla durata scelta e conta il tempo restante', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByText('15:00')).toBeOnTheScreen();
  await passano(65);
  expect(screen.getByText('13:55')).toBeOnTheScreen();
});

it('il lettore di schermo può conoscere il valore del conto alla rovescia', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByRole('timer', { name: 'Tempo restante, 15:00' })).toBeOnTheScreen();
});

it('il ritorno del timer conclude e salva il tempo effettivo prima di una nuova pratica', async () => {
  await render(<Pratica ora={ora} />);
  await fireEvent.press(screen.getByText('Inizio'));
  await passano(130);
  await fireEvent.press(screen.getByRole('button', { name: 'Torna alla pratica' }));
  expect(sessioni.salvaSessione).toHaveBeenCalledWith(expect.objectContaining({ fine: adesso }), { tipo: 'meditazione', emozioniPrima: [] });
  await fireEvent.press(screen.getByText('Altra sessione'));
  expect(screen.getByText('Timer libero')).toBeOnTheScreen();
});

it('presenta il timer senza slogan decorativi', async () => {
  await render(<Pratica ora={ora} />);
  expect(screen.queryByText('Il tuo tempo.')).toBeNull();
  expect(screen.getByRole('button', { name: 'Inizio' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.queryByTestId('sfera-pratica')).toBeNull();
  expect(screen.getByRole('timer')).toBeOnTheScreen();
});

it('mostra la frase personale nel timer al posto del titolo, senza un piè di pagina fisso', async () => {
  const testo = /“Se è per me, mostrami i segni\.\s+Se non lo è, togli il desiderio dal mio cuore\.”/;
  await render(<Pratica ora={ora} />);
  expect(screen.queryByText(/Se è destinato a me/)).not.toBeOnTheScreen();
  expect(screen.queryByText(testo)).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Inizio'));
  expect(screen.getByText(testo)).toBeOnTheScreen();
  expect(screen.queryByText('Uno spazio per te.')).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Pausa'));
  expect(screen.getByText(testo)).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Ripresa'));
  await passano(130);
  await fireEvent.press(screen.getByText('Fine'));
  expect(screen.queryByText(testo)).not.toBeOnTheScreen();
});
