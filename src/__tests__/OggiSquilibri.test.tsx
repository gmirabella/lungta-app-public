import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SQLite from 'expo-sqlite';
import { leggiSquilibri, rispondiSquilibri } from '../lib/checkIn';
import { salvaImpostazioni } from '../lib/impostazioni';
import { Oggi } from '../schermate/Oggi';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

// Knowledge base di prova con nomi fittizi: nessun contenuto spirituale o rimedio inventato.
jest.mock('../kb/kb.json', () => {
  const base = { ambitiConsiglio: ['mente'], stato: 'verificato', daEvitareIn: [], fonte: { testo: 'Fonte di prova' } };
  return {
    versione: 'prova',
    voci: [
      { ...base, tipo_voce: 'pratica', id: 'alfa', nome: 'Alfa', tradizione: 'yoga', tipo: 'pranayama', focus: ['mente'],
        richiedeTrasmissione: false, richiedeIniziazione: false, irata: false },
      { ...base, tipo_voce: 'rimedio', id: 'rimedio-prova', nome: 'Rimedio di prova', tradizione: 'ayurveda', tipo: 'tisana', squilibri: ['vata'] },
      { ...base, tipo_voce: 'rimedio', id: 'rimedio-escluso', nome: 'Rimedio escluso', tradizione: 'ayurveda', tipo: 'tisana',
        squilibri: ['vata'], daEvitareIn: ['gravidanza'] },
      { ...base, tipo_voce: 'domanda_squilibrio', id: 'domanda-prova', testo: 'Domanda di prova?',
        risposte: [{ testo: 'Risposta vata', squilibri: ['vata'] }, { testo: 'Risposta neutra', squilibri: [] }] }
    ]
  };
});

jest.mock('../lib/db', () => ({ leggiConsiglio: jest.fn().mockResolvedValue(null), salvaConsiglio: jest.fn() }));
jest.mock('../lib/allenamenti', () => ({
  ALLENAMENTI: jest.requireActual('../lib/allenamenti').ALLENAMENTI,
  alternaAllenamento: jest.fn(),
  allenamentiDelGiorno: jest.fn().mockResolvedValue([]),
  allenamentiTra: jest.fn().mockResolvedValue([])
}));
jest.mock('../lib/sessioni', () => ({ sessioniTra: jest.fn().mockResolvedValue([]) }));
jest.mock('../lib/preset', () => ({ presetRecenti: jest.fn().mockResolvedValue([]) }));

// Luna piena del 17 ottobre 2024: fuori dalla finestra del giorno 8.
const lunaPiena = new Date('2024-10-17T10:26:00Z');
// L'11 ottobre 2024 al mattino è il giorno lunare 8.
const giornoOtto = new Date(2024, 9, 11, 10);

function worker() {
  const fetch = jest.fn().mockResolvedValue({ ok: false, status: 502, json: async () => ({}) });
  globalThis.fetch = fetch as jest.Mock;
  return fetch;
}
const corpoInviato = (fetch: jest.Mock) => fetch.mock.calls.map(([, init]) => JSON.parse(init.body)).find(r => r.tipo === 'sintonia');

beforeAll(() => {
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(sqliteInMemoria());
});

it('dopo le risposte il consiglio riceve gli squilibri e alza i rimedi, senza quelli controindicati con l\'interruttore', async () => {
  await rispondiSquilibri('2024-10-11', 'domanda-prova', { testo: 'Risposta vata', squilibri: ['vata'] });
  await salvaImpostazioni({ cercandoAttivamente: true });
  const fetch = worker();
  await render(<Oggi adesso={lunaPiena} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Conferma la sintonia' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
  await waitFor(() => expect(corpoInviato(fetch)).toBeDefined());
  const corpo = corpoInviato(fetch);
  expect(corpo.contesto.periodo.squilibri).toEqual(['vata']);
  expect(corpo.candidati.mente.map((c: { id: string }) => c.id)).toEqual(['rimedio-prova', 'alfa']);
});

it('la scheda degli squilibri compare nei giorni del giorno 8 e un tocco salva la risposta', async () => {
  worker();
  const primo = await render(<Oggi adesso={lunaPiena} />);
  await screen.findByText('Consiglio per te');
  expect(screen.queryByText('Domanda di prova?')).toBeNull();
  await primo.unmount();

  worker();
  await render(<Oggi adesso={giornoOtto} />);
  expect(await screen.findByText('Domanda di prova?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Risposta neutra' }));
  await waitFor(async () =>
    expect(await leggiSquilibri('2024-10-11')).toEqual([{ domandaId: 'domanda-prova', risposta: 'Risposta neutra', squilibri: [] }])
  );
});
