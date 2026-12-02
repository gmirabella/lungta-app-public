jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import * as SQLite from 'expo-sqlite';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Linking } from 'react-native';
import Archivio from '../../app/(tabs)/archivio';
import PraticaRoute from '../../app/(tabs)/pratica';
import * as pratichePersonali from '../lib/pratichePersonali';
import { elencaPreset } from '../lib/preset';
import { famiglie } from '../lib/archivio';
import { rispondiSquilibri } from '../lib/checkIn';
import { chiaveGiorno } from '../lib/data';
import { SCHEMA_SINTONIA } from '../lib/sintonia';
import { svuota } from '../test/sqliteFinto';
import { PaginaScheda } from '../ui/PaginaScheda';
import { Pratica } from '../schermate/Pratica';
import { SCHEMA_CHECK_IN } from '../lib/checkIn';
import { esportaDati } from '../lib/backup/dati';

beforeEach(() => svuota());
afterEach(() => {
  jest.restoreAllMocks();
  (useFocusEffect as jest.Mock).mockReset();
});

async function apriModulo() {
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Nuova pratica' }));
}

it('nel timer mostra lo stato iniziale e registra il cambiamento finale senza zone o AI', async () => {
  jest.useFakeTimers();
  let tempo = Date.UTC(2026, 10, 5, 10);
  const rete = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  try {
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_CHECK_IN);
    await db.runAsync('INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, ?, ?, ?)', ['iniziale', 'sintonia_osservata', '2026-11-05', JSON.stringify({ stati: [{ id: 'stato-ansia', nome: 'Ansia' }], zone: [{ id: 'zona-testa', nome: 'Testa' }] })]);
    await render(<Pratica ora={() => tempo} />);
    await fireEvent.press(screen.getByText('Inizio'));
    expect(screen.getByTestId('sfera-pratica')).toBeOnTheScreen();
    expect(screen.queryByText('Dove lo sento')).toBeNull();
    tempo += 130000;
    await act(async () => { jest.advanceTimersByTime(1000); });
    await fireEvent.press(screen.getByText('Fine'));
    expect(await screen.findByRole('button', { name: 'Salva le emozioni' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ansia' })).toHaveProp('accessibilityState', { selected: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Ansia' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Serenità' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Salva le emozioni' }));
    expect(await screen.findByText('Emozioni salvate')).toBeOnTheScreen();
    const [sessione] = (await esportaDati()).tabelle.sessione;
    expect(sessione).toMatchObject({ emozioni_prima: JSON.stringify([{ id: 'stato-ansia', nome: 'Ansia' }]), emozioni_dopo: JSON.stringify([{ id: 'stato-serenita', nome: 'Serenità' }]) });
    expect(rete).not.toHaveBeenCalled();
  } finally { jest.useRealTimers(); }
});

it('dopo il video permette di saltare e conserva lo stato precedente senza sfera o AI', async () => {
  jest.useFakeTimers();
  let tempo = Date.UTC(2026, 10, 5, 10);
  const rete = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  try {
    const stati = [{ id: 'stato-ansia', nome: 'Ansia' }];
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_CHECK_IN);
    await db.runAsync('INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, ?, ?, ?)', ['prima-video', 'sintonia_osservata', '2026-11-05', JSON.stringify({ stati, zone: [] })]);
    await render(<Pratica ora={() => tempo} preset={{ id: 'video-prova', nome: 'Video di prova', durataSec: 600, campana: true, link: 'https://www.youtube.com/watch?v=APUaYeRC8g8' }} />);
    await fireEvent.press(screen.getByText('Inizio'));
    expect(screen.getByTestId('webview')).toBeOnTheScreen();
    expect(screen.queryByTestId('sfera-pratica')).toBeNull();
    tempo += 130000;
    await act(async () => { jest.advanceTimersByTime(1000); });
    await fireEvent.press(screen.getByText('Fine'));
    expect(await screen.findByRole('button', { name: 'Salva le emozioni' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ansia' })).toHaveProp('accessibilityState', { selected: true });
    expect(screen.queryByText('Dove lo sento')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Salta' }));
    expect(screen.getByText('Lo stato precedente resta invariato')).toBeOnTheScreen();
    const [sessione] = (await esportaDati()).tabelle.sessione;
    expect(sessione.emozioni_prima).toBe(JSON.stringify(stati));
    expect(sessione.emozioni_dopo).toBeNull();
    expect(await require('../lib/sintonia').leggiOsservazioneSintonia('2026-11-05')).toMatchObject({ stati });
    expect(rete).not.toHaveBeenCalled();
  } finally { jest.useRealTimers(); }
});

it('presenta le famiglie in una griglia di icone con nomi e mantiene la navigazione', async () => {
  await render(<Archivio />);
  const griglia = screen.getByTestId('griglia-famiglie');
  expect(griglia).toHaveStyle({ flexDirection: 'row', flexWrap: 'wrap' });
  expect(griglia.queryAll(nodo => nodo.type === 'Image')).toHaveLength(0);
  expect(within(griglia).getAllByRole('button')).toHaveLength(famiglie.length);
  for (const [, nome] of famiglie) expect(within(griglia).getByRole('button', { name: nome })).toBeOnTheScreen();
  await fireEvent.press(within(griglia).getByRole('button', { name: 'Respiro' }));
  expect(screen.queryByTestId('griglia-famiglie')).toBeNull();
  expect(screen.getByRole('button', { name: 'Indietro' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Indietro' }));
  expect(screen.getByTestId('griglia-famiglie')).toBeOnTheScreen();
});

it('tiene aperte istruzioni e precauzioni e permette di consultare il contesto secondario', async () => {
  await render(<PaginaScheda scheda={{ id: 'scheda-prova', nome: 'Scheda di prova', tipo_voce: 'pratica', tipo: 'meditazione',
    tradizione: 'personale', famiglia: 'respiro', stato: 'verificato', istruzioni: 'Istruzioni della scheda.',
    note: 'Contesto secondario della scheda.', daEvitareIn: ['stomaco_pieno'] }}
    onAvvia={jest.fn()} onPreset={jest.fn()} onLink={jest.fn()} />);
  expect(screen.getByText('Istruzioni della scheda.')).toBeOnTheScreen();
  expect(screen.getByText('a stomaco pieno')).toBeOnTheScreen();
  expect(screen.queryByText(/Contesto secondario della scheda/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Dalla tradizione' })).toHaveProp('accessibilityState', { expanded: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Dalla tradizione' }));
  expect(screen.getByText(/Contesto secondario della scheda/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Dalla tradizione' })).toHaveProp('accessibilityState', { expanded: true });
  await fireEvent.press(screen.getByRole('button', { name: 'Dalla tradizione' }));
  expect(screen.queryByText(/Contesto secondario della scheda/)).toBeNull();
  expect(screen.getByText('Istruzioni della scheda.')).toBeOnTheScreen();
  expect(screen.getByText('a stomaco pieno')).toBeOnTheScreen();
});

it('distingue nome e nota dei passi e lascia consultare i dettagli senza segnare completamenti', async () => {
  await render(<PaginaScheda scheda={{ id: 'passi-prova', nome: 'Scheda di prova', tipo_voce: 'pratica', tipo: 'meditazione',
    tradizione: 'personale', famiglia: 'respiro', stato: 'verificato', passi: [
      { nome: 'Primo passo', nota: 'Nota del primo passo.' }, { nome: 'Secondo passo' }
    ] }} onAvvia={jest.fn()} onPreset={jest.fn()} onLink={jest.fn()} />);
  expect(screen.getByText('Primo passo')).toBeOnTheScreen();
  expect(screen.getByText('Nota del primo passo.')).toBeOnTheScreen();
  expect(screen.getByText('Secondo passo')).toBeOnTheScreen();
  const dettaglio = screen.getByRole('button', { name: 'Dettaglio del passo 1: Primo passo' });
  expect(dettaglio).toHaveProp('accessibilityState', { expanded: true });
  await fireEvent.press(dettaglio);
  expect(screen.queryByText('Nota del primo passo.')).toBeNull();
  expect(screen.getByText('Primo passo')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Dettaglio del passo 1: Primo passo' }));
  expect(screen.getByText('Nota del primo passo.')).toBeOnTheScreen();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
});

it('in una famiglia non compaiono le voci ancora da verificare', async () => {
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Respiro' }));
  expect(screen.queryByRole('button', { name: 'Śītalī' })).toBeNull();
  expect(screen.queryByRole('button', { name: /verificat/i })).toBeNull();
});

it('permette di aprire il timer libero dalla famiglia Timer', async () => {
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Timer' }));
  expect(screen.getByRole('button', { name: 'Apri il timer libero' })).toBeOnTheScreen();
});

it('le Cinque Grandi Madri sono consultabili con fonte e video; il timer c’è, ma senza una durata rituale inventata', async () => {
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Autoguarigione NgalSo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Le Cinque Grandi Madri · riferimenti NgalSo' }));
  expect(screen.getByText(/Akash Devi/)).toBeOnTheScreen();
  expect(screen.getByText(/Pandaravasini/)).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: 'Il contenuto originale ↗' })).toBeOnTheScreen();
  expect(screen.getByRole('link', { name: 'La fonte online ↗' })).toBeOnTheScreen();
  // Con il video, la scheda apre il timer: la durata si sceglie in Pratica, nessuna è proposta.
  expect(screen.getByRole('button', { name: 'Timer della pratica' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /Timer di \d+ minuti/ })).toBeNull();
});

it('una pratica propria aggiunta compare nella sua famiglia e da lì si avvia come preset', async () => {
  const push = jest.fn();
  (useRouter as jest.Mock).mockReturnValue({ push });
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Nuova pratica' }));
  await fireEvent.changeText(screen.getByLabelText('nome della pratica'), 'Respiro del corso');
  await fireEvent.changeText(screen.getByLabelText('durata in minuti'), '12');
  await fireEvent.changeText(screen.getByLabelText('istruzioni'), 'Come al corso del giovedì.');
  await fireEvent.press(screen.getByRole('button', { name: 'Prāṇāyāma' }));
  await fireEvent.press(screen.getByRole('button', { name: 'famiglia Respiro' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));

  await fireEvent.press(await screen.findByRole('button', { name: 'Respiro' }));
  expect(await screen.findByText('Pratica propria · Prāṇāyāma')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Respiro del corso' }));
  expect(screen.getByText('Come al corso del giovedì.')).toBeOnTheScreen();
  expect(screen.getByText('Pratica propria')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Un preset da questa scheda' }));
  expect(screen.getByLabelText('nome del preset').props.value).toBe('Respiro del corso');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));

  const [preset] = await elencaPreset();
  expect(preset).toMatchObject({ nome: 'Respiro del corso', durataSec: 720, famiglia: 'respiro' });
  expect(preset.praticaId).toMatch(/^propria-/);
  expect(push).toHaveBeenCalledWith({ pathname: '/pratica', params: { preset: preset.id } });
});

it('se manca qualcosa il modulo lo dice e non salva', async () => {
  await apriModulo();
  await fireEvent.changeText(screen.getByLabelText('nome della pratica'), 'Respiro del corso');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));
  expect(screen.getByText('Servono un nome e i minuti, in numero intero.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('durata in minuti'), '12');
  await fireEvent.changeText(screen.getByLabelText('link'), 'www.example.org');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));
  expect(screen.getByText('Il link va scritto per intero, con http:// o https://.')).toBeOnTheScreen();
  expect(await pratichePersonali.elencaPratichePersonali()).toEqual([]);
});

it('se il salvataggio non riesce il modulo resta aperto e lo dice', async () => {
  jest.spyOn(pratichePersonali, 'creaPraticaPersonale').mockRejectedValue(new Error('disco pieno'));
  await apriModulo();
  await fireEvent.changeText(screen.getByLabelText('nome della pratica'), 'Respiro del corso');
  await fireEvent.changeText(screen.getByLabelText('durata in minuti'), '12');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva' }));
  expect(await screen.findByText('Non è stato possibile salvare la pratica.')).toBeOnTheScreen();
  expect(screen.getByLabelText('nome della pratica')).toBeOnTheScreen();
});

it('tornando sulla tab le pratiche proprie si rileggono, per esempio dopo un ripristino', async () => {
  const alFocus: (() => void)[] = [];
  (useFocusEffect as jest.Mock).mockImplementation((cb: () => void) => alFocus.push(cb));
  await render(<Archivio />);
  await act(async () => {});
  await pratichePersonali.creaPraticaPersonale({ nome: 'Dopo il ripristino', tipo: 'mantra', durataMin: 10 });
  await fireEvent.press(screen.getByRole('button', { name: 'Altro' }));
  expect(screen.queryByRole('button', { name: 'Dopo il ripristino' })).toBeNull();
  await act(async () => {
    alFocus.forEach(cb => cb());
  });
  expect(await screen.findByRole('button', { name: 'Dopo il ripristino' })).toBeOnTheScreen();
});

it('due pratiche proprie con lo stesso nome compaiono entrambe, senza chiavi duplicate', async () => {
  const errori = jest.spyOn(console, 'error').mockImplementation(() => {});
  await pratichePersonali.creaPraticaPersonale({ nome: 'Mantra', tipo: 'mantra', durataMin: 10 });
  await pratichePersonali.creaPraticaPersonale({ nome: 'Mantra', tipo: 'mantra', durataMin: 20 });
  await render(<Archivio />);
  await act(async () => {});
  await fireEvent.press(screen.getByRole('button', { name: 'Altro' }));
  expect(screen.getAllByRole('button', { name: 'Mantra' })).toHaveLength(2);
  expect(errori.mock.calls.flat().join(' ')).not.toMatch(/same key/);
});

describe('pagina della scheda', () => {
  const { useLocalSearchParams } = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
  afterEach(() => useLocalSearchParams.mockReset().mockReturnValue({}));

  async function apriPropria() {
    await pratichePersonali.creaPraticaPersonale({ nome: 'Respiro del corso', tipo: 'pranayama', durataMin: 12, istruzioni: 'Come al corso.', famiglia: 'respiro' });
    await render(<Archivio />);
    await act(async () => {});
    await fireEvent.press(screen.getByRole('button', { name: 'Respiro' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Respiro del corso' }));
  }

  it('in cima nome, tradizione, famiglia e durata; poi i contenuti con titoli leggibili e la fonte', async () => {
    await apriPropria();
    expect(screen.getByRole('header', { name: 'Respiro del corso' })).toBeOnTheScreen();
    expect(screen.getByText('Pratica propria · Prāṇāyāma')).toBeOnTheScreen();
    expect(screen.getByText('12 minuti')).toBeOnTheScreen();
    expect(screen.getByText('Come si pratica')).toBeOnTheScreen();
    expect(screen.getByText('Come al corso.')).toBeOnTheScreen();
    expect(screen.queryByText('Durata minima · minuti')).toBeNull();
  });

  it('l\'azione principale apre il timer con la durata della pratica e spiega cosa succede', async () => {
    const push = jest.fn();
    (useRouter as jest.Mock).mockReturnValue({ push });
    await apriPropria();
    expect(screen.getByText('Si apre il timer con questa pratica e 12 minuti già impostati. Il tempo parte da Inizio, e la durata resta modificabile.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Timer di 12 minuti' }));
    await act(async () => {});
    await fireEvent.press(screen.getByRole('button', { name: 'Timer di 12 minuti' }));
    await act(async () => {});

    const preset = await elencaPreset();
    expect(preset).toHaveLength(1);
    expect(preset[0]).toMatchObject({ nome: 'Respiro del corso', durataSec: 720, famiglia: 'respiro' });
    expect(push).toHaveBeenNthCalledWith(1, { pathname: '/pratica', params: { preset: preset[0].id, avvio: expect.any(String) } });
    expect(push).toHaveBeenNthCalledWith(2, { pathname: '/pratica', params: { preset: preset[0].id, avvio: expect.any(String) } });
    // Ogni avvio porta un segno nuovo: Pratica, che resta montata, si reimposta anche con lo stesso preset.
    expect(push.mock.calls[0][0].params.avvio).not.toBe(push.mock.calls[1][0].params.avvio);
  });

  it('un link con ?scheda= apre direttamente una scheda visibile, e indietro porta alla sua famiglia', async () => {
    const id = await pratichePersonali.creaPraticaPersonale({ nome: 'Dal consiglio', tipo: 'mantra', durataMin: 10, famiglia: 'tara' });
    useLocalSearchParams.mockReturnValue({ scheda: id });
    await render(<Archivio />);
    expect(await screen.findByRole('header', { name: 'Dal consiglio' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.getByRole('button', { name: 'Dal consiglio' })).toBeOnTheScreen();
  });

  it('lo stesso link, toccato di nuovo dopo essere tornati indietro, riapre la scheda', async () => {
    const id = await pratichePersonali.creaPraticaPersonale({ nome: 'Dal consiglio', tipo: 'mantra', durataMin: 10, famiglia: 'tara' });
    const setParams = jest.fn();
    (useRouter as jest.Mock).mockReturnValue({ push: jest.fn(), setParams });
    useLocalSearchParams.mockReturnValue({ scheda: id });
    const { rerender } = await render(<Archivio />);
    expect(await screen.findByRole('header', { name: 'Dal consiglio' })).toBeOnTheScreen();
    expect(setParams).toHaveBeenCalledWith({ scheda: undefined });
    // Il router toglie il parametro, poi Oggi lo rimette con lo stesso id.
    useLocalSearchParams.mockReturnValue({});
    await rerender(<Archivio />);
    await fireEvent.press(screen.getByRole('button', { name: 'Indietro' }));
    expect(screen.queryByRole('header', { name: 'Dal consiglio' })).toBeNull();
    useLocalSearchParams.mockReturnValue({ scheda: id });
    await rerender(<Archivio />);
    expect(await screen.findByRole('header', { name: 'Dal consiglio' })).toBeOnTheScreen();
  });

  it('un link a una voce non visibile lascia l\'elenco delle famiglie', async () => {
    useLocalSearchParams.mockReturnValue({ scheda: 'baduanjin' });
    await render(<Archivio />);
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Respiro' })).toBeOnTheScreen();
    expect(screen.queryByText('Baduanjin – Gli otto pezzi di broccato')).toBeNull();
  });
});

it('dalla stessa scheda, un secondo avvio riporta Pratica ai minuti della scheda', async () => {
  const { useLocalSearchParams } = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };
  const push = jest.fn();
  (useRouter as jest.Mock).mockReturnValue({ push });
  await pratichePersonali.creaPraticaPersonale({ nome: 'Scheda A', tipo: 'mantra', durataMin: 12, famiglia: 'respiro' });
  const { unmount } = await render(<Archivio />);
  await act(async () => {});
  await fireEvent.press(screen.getByRole('button', { name: 'Respiro' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Scheda A' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Timer di 12 minuti' }));
  await act(async () => {});
  await new Promise(r => setTimeout(r, 5));
  await fireEvent.press(screen.getByRole('button', { name: 'Timer di 12 minuti' }));
  await act(async () => {});
  await unmount();

  // La tab di Pratica resta montata fra i due avvii: cambiano solo i parametri.
  useLocalSearchParams.mockReturnValue(push.mock.calls[0][0].params);
  const pratica = await render(<PraticaRoute />);
  expect(await screen.findByLabelText('12 minuti')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'un minuto in più' }));
  expect(screen.getByLabelText('13 minuti')).toBeOnTheScreen();
  useLocalSearchParams.mockReturnValue(push.mock.calls[1][0].params);
  await pratica.rerender(<PraticaRoute />);
  expect(await screen.findByLabelText('12 minuti')).toBeOnTheScreen();
  useLocalSearchParams.mockReset().mockReturnValue({});
});

it('consulta il momento, le emozioni e le zone senza OM o accesso alla rete', async () => {
  const rete = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  const apriLink = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('Offline'));
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ayurveda Studies' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Mattina' }));
  expect(screen.getByText('Pulisci la lingua dopo i denti')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Esplora' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Nervosismo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Spalle e collo' }));
  expect(screen.getByText('Alzati al tuo ritmo')).toBeOnTheScreen();
  expect(screen.getByText(/Appoggia gli avambracci/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Durante il giorno' }));
  expect(screen.getByText('Un minuto per ritrovare l’appoggio')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Nervosismo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Serenità' }));
  expect(screen.getByText('Riconosci un momento che vuoi ricordare')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Dispense e fonti' }));
  expect(screen.getByText(/Il momento in cui emerge una sensazione/)).toBeOnTheScreen();
  expect(apriLink).not.toHaveBeenCalled();
  expect(rete).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Approfondimenti ayurvedici' }));
  expect(screen.getByRole('button', { name: /Cannella/ })).toBeOnTheScreen();
});

it('ritrova la sintonia confermata in OM e tiene distinte costituzione e assestamento', async () => {
  const rete = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline'));
  const oggi = new Date();
  const data = chiaveGiorno(oggi);
  const scelte = { stati: [{ id: 'stato-attaccamento', nome: 'Attaccamento' }],
    zone: [{ id: 'zona-pancia', nome: 'Pancia e digestione' }] };
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_SINTONIA);
  await db.runAsync('INSERT INTO sintonia VALUES (?, ?, ?, ?, ?)', [data, JSON.stringify(scelte), 'legacy', JSON.stringify({
    versione: 2, tipo: 'sintonia', confermaId: 'legacy', proposte: { corpo: null, mente: null, spirituale: null }
  }), 1]);
  await rispondiSquilibri(data, 'domanda-mente', { testo: 'Agitata', squilibri: ['vata'] });
  await render(<Archivio />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ayurveda Studies' }));
  expect(await screen.findByText(/Come ti senti · Attaccamento/)).toBeOnTheScreen();
  expect(screen.getByText(/Dove lo senti · Pancia e digestione/)).toBeOnTheScreen();
  expect(screen.getByText(/Quando cerco una risposta/)).toBeOnTheScreen();
  expect(screen.getByText(/quando la sensazione è comparsa/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Costituzione ayurvedica' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Pitta prevalente' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Vata secondario' }));
  expect(await screen.findByText(/Costituzione · Pitta e Vata/)).toBeOnTheScreen();
  expect(screen.getByText('Ultimo assestamento · Vata')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Sera' }));
  expect(screen.getByText('Automassaggio tiepido alle mani')).toBeOnTheScreen();
  expect(rete).not.toHaveBeenCalled();
});
