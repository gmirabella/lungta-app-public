import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Percorso } from '../schermate/Percorso';
import * as allenamenti from '../lib/allenamenti';
import * as sessioni from '../lib/sessioni';

const ore = (m: number, g: number, h: number) => new Date(2026, m - 1, g, h).toISOString();

const SESSIONI = [
  { tipo: 'meditazione', inizio: ore(10, 26, 7), durataEffettivaSec: 600 },
  { tipo: 'meditazione', inizio: ore(11, 1, 21), durataEffettivaSec: 900 },
  { tipo: 'pranayama', inizio: ore(10, 28, 7), durataEffettivaSec: 300 },
  { tipo: 'yoga_nidra', inizio: ore(10, 5, 22), durataEffettivaSec: 1800 },
  { tipo: 'autoguarigione', nome: 'Autoguarigione II · corto', inizio: ore(10, 13, 7), durataEffettivaSec: 1500 }
];
const ALLENAMENTI = [
  { data: '2026-10-27', tipo: 'muay_thai' as const },
  { data: '2026-10-10', tipo: 'sparring' as const },
  { data: '2026-10-31', tipo: 'yoga_studio' as const },
  { data: '2026-10-13', tipo: 'yoga_studio' as const }
];

jest.mock('../lib/sessioni', () => ({ sessioniTra: jest.fn() }));
jest.mock('../lib/allenamenti', () => ({
  ALLENAMENTI: jest.requireActual('../lib/allenamenti').ALLENAMENTI,
  allenamentiTra: jest.fn(), aggiungiAllenamento: jest.fn().mockResolvedValue(undefined) }));

const giorno = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

beforeEach(() => {
  jest.clearAllMocks();
  (sessioni.sessioniTra as jest.Mock).mockImplementation(async (da: Date, a: Date) =>
    SESSIONI.filter(s => new Date(s.inizio) >= da && new Date(s.inizio) < a)
  );
  (allenamenti.allenamentiTra as jest.Mock).mockImplementation(async (da: string, a: string) =>
    ALLENAMENTI.filter(x => x.data >= da && x.data < a)
  );
});

const giovedi = new Date(2026, 9, 29, 12);

it('tiene selezionabili i giorni senza comprimere i controlli sul Titan', async () => {
  await render(<Percorso adesso={giovedi} />);
  const giorno = await screen.findByLabelText('Pratica lunedì 26 ottobre');
  expect(giorno).toHaveStyle({ minWidth: 44, minHeight: 44 });
  expect(screen.getByLabelText('Settimana precedente')).toHaveStyle({ minWidth: 44, minHeight: 44 });
  await fireEvent.press(giorno);
  expect(await screen.findByTestId('storico')).toBeOnTheScreen();
});

it('in cima segna i giorni della settimana con pratiche e allenamenti, senza obiettivi', async () => {
  await render(<Percorso adesso={giovedi} />);
  expect(await screen.findByText('Questa settimana')).toBeOnTheScreen();
  expect(screen.getByText('30 minuti')).toBeOnTheScreen();
  expect(screen.getByText('Meditazione 25 min · Pranayama 5 min')).toBeOnTheScreen();
  expect(screen.getByLabelText('Pratica lunedì 26 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Nessuna pratica martedì 27 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Muay Thai martedì 27 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Niente Sparring martedì 27 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Oggi, giovedì 29 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Yoga in studio sabato 31 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('Niente Yoga in studio venerdì 30 ottobre')).toBeOnTheScreen();
  expect(screen.queryByText('Nessuna pratica in questa settimana.')).toBeNull();
  expect(screen.getByText('ottobre 2026')).toBeOnTheScreen();
  expect(screen.getByText('Yoga nidra')).toBeOnTheScreen();
  expect(screen.queryByText(/%|obiettivo|serie|record/i)).toBeNull();
});

it('quando cambia il giorno torna alla settimana corrente e sposta oggi', async () => {
  const { rerender } = await render(<Percorso adesso={new Date(2026, 10, 1, 23, 50)} />);
  expect(await screen.findByLabelText('Oggi, domenica 1 novembre')).toBeOnTheScreen();
  await rerender(<Percorso adesso={new Date(2026, 10, 2, 0, 10)} />);
  expect(await screen.findByLabelText('Oggi, lunedì 2 novembre')).toBeOnTheScreen();
  expect(screen.getByText('Nessuna pratica in questa settimana.')).toBeOnTheScreen();
});

it('senza sessioni né allenamenti lo dice con una frase sobria', async () => {
  await render(<Percorso adesso={new Date(2026, 9, 21, 12)} />);
  expect(await screen.findByText('Nessuna pratica in questa settimana.')).toBeOnTheScreen();
});

it('torna alla settimana precedente', async () => {
  await render(<Percorso adesso={giovedi} />);
  await screen.findByText('Questa settimana');
  await fireEvent.press(screen.getByLabelText('Settimana precedente'));
  expect(await screen.findByText('19 – 25 ottobre')).toBeOnTheScreen();
  expect(screen.getByText('Nessuna pratica in questa settimana.')).toBeOnTheScreen();
  expect(screen.queryByLabelText(/^Oggi/)).toBeNull();
});

it('aggiunge un allenamento in un giorno passato della settimana', async () => {
  await render(<Percorso adesso={giovedi} />);
  await screen.findByText('Questa settimana');
  await fireEvent.press(screen.getByLabelText('lunedì 26 ottobre'));
  await fireEvent.press(screen.getByLabelText('Sparring nel giorno scelto'));
  expect(allenamenti.aggiungiAllenamento).toHaveBeenCalledWith('sparring', giorno(new Date(2026, 9, 26)));
});

it('aggiunge lo yoga in studio in un giorno passato, come gli altri allenamenti', async () => {
  await render(<Percorso adesso={giovedi} />);
  await screen.findByText('Questa settimana');
  await fireEvent.press(screen.getByLabelText('martedì 27 ottobre'));
  await fireEvent.press(screen.getByLabelText('Yoga in studio nel giorno scelto'));
  expect(allenamenti.aggiungiAllenamento).toHaveBeenCalledWith('yoga_studio', giorno(new Date(2026, 9, 27)));
});

it('toccando un giorno della settimana mostra cosa si è praticato', async () => {
  await render(<Percorso adesso={giovedi} />);
  await screen.findByText('Questa settimana');
  await fireEvent.press(screen.getByLabelText('Muay Thai martedì 27 ottobre'));
  expect(within(await screen.findByTestId('storico')).getByText('martedì 27 ottobre')).toBeOnTheScreen();
  expect(within(screen.getByTestId('storico')).getByText('Muay Thai')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Pratica lunedì 26 ottobre'));
  expect(await screen.findByText('Meditazione · 10 min')).toBeOnTheScreen();
});

it('nella settimana passata lo storico mostra il nome della pratica', async () => {
  await render(<Percorso adesso={giovedi} />);
  await screen.findByText('Questa settimana');
  await fireEvent.press(screen.getByLabelText('Settimana precedente'));
  await screen.findByText('19 – 25 ottobre');
  await fireEvent.press(screen.getByLabelText('Settimana precedente'));
  await fireEvent.press(await screen.findByLabelText('Pratica martedì 13 ottobre'));
  expect(await screen.findByText('Autoguarigione II · corto · 25 min')).toBeOnTheScreen();
  expect(within(screen.getByTestId('storico')).getByText('Yoga in studio')).toBeOnTheScreen();
});

it('toccando un evento del calendario mostra fonte e dettaglio distinti dallo storico', async () => {
  await render(<Percorso adesso={new Date(2026, 10, 2, 12)} />);
  await fireEvent.press(await screen.findByText("7 novembre · Metà dell'autunno"));
  expect(await screen.findByText('Fonte del calcolo')).toBeOnTheScreen();
  expect(screen.queryByTestId('storico')).toBeNull();
});

it('nel mese segna i punti solari senza ricorrenze NgalSo non verificate', async () => {
  await render(<Percorso adesso={new Date(2026, 10, 2, 12)} />);
  expect(await screen.findByText('novembre 2026')).toBeOnTheScreen();
  expect(screen.getByText("7 novembre · Metà dell'autunno")).toBeOnTheScreen();
  expect(screen.queryByText(/novembre · Tara e Buddha della Medicina$/)).toBeNull();
});


it('il calendario può raggiungere anche un mese futuro', async () => {
  await render(<Percorso adesso={new Date(2026, 10, 20, 12)} />);
  await screen.findByText('novembre 2026');
  await fireEvent.press(screen.getByLabelText('Mese successivo'));
  expect(await screen.findByText('dicembre 2026')).toBeOnTheScreen();
  expect(await screen.findByText(/21 dicembre · Solstizio d.inverno/)).toBeOnTheScreen();
});
