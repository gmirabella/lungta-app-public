import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { Oggi } from '../schermate/Oggi';
import { LetturaOggi } from '../ui/LetturaOggi';
import { leggiSintonia } from '../lib/sintonia';
import { allenamentiDelGiorno } from '../lib/allenamenti';
import { svuota } from '../test/sqliteFinto';
import { registraEmozioniFinali, salvaSessione } from '../lib/sessioni';
import { avvia, ferma } from '../lib/timer';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
// Nomi fittizi: i dati di prova non aggiungono contenuti spirituali.
jest.mock('../kb/kb.json', () => {
  const pratica = (id: string, nome: string, extra = {}) => ({ tipo_voce: 'pratica', id, nome, tradizione: 'yoga', tipo: 'pranayama', stato: 'verificato', ambitiConsiglio: ['mente'], focus: ['mente'], durataMin: 5, durataMax: 10, daEvitareIn: [], richiedeTrasmissione: false, richiedeIniziazione: false, irata: false, fonte: { testo: 'Fonte di prova' }, ...extra });
  return { versione: 'prova', voci: [
    pratica('alfa', 'Alfa', { momentiPropizi: [{ tipo: 'giorno_lunare', valori: [15] }] }), pratica('beta', 'Beta'), pratica('gamma', 'Gamma'), pratica('delta', 'Delta', { stati: ['stato-prova'] }),
    { tipo_voce: 'etichetta_stato', id: 'stato-prova', nome: 'Stato di prova', stato: 'verificato' },
    { tipo_voce: 'etichetta_zona', id: 'zona-prova', nome: 'Zona da verificare', stato: 'DA_VERIFICARE' }
  ] };
});
jest.mock('../lib/allenamenti', () => ({
  ...jest.requireActual('../lib/allenamenti'), allenamentiDelGiorno: jest.fn().mockResolvedValue([]), allenamentiTra: jest.fn().mockResolvedValue([])
}));
jest.mock('../lib/preset', () => ({ presetRecenti: jest.fn().mockResolvedValue([]) }));
// Lo sguardo ha test propri; qui interessa la sua finestra nella composizione.
jest.mock('../lib/sguardo', () => ({ ...jest.requireActual('../lib/sguardo'), sguardoDiOggi: jest.fn().mockResolvedValue({ osservazione: 'Osservazione della luna piena.', domanda: 'Una domanda?' }) }));
const lunaPiena = new Date('2024-10-17T10:26:00Z');
function worker(...risposte: Array<{ testo: string; praticaIds: string[] } | null>) {
  const rete = jest.fn(async (_url, init) => {
    const r = JSON.parse(init.body);
    if (r.tipo === 'lettura_giorno') return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: r.tipo, testo: 'Lettura del giorno di prova.', fonteIds: ['luna'] }) };
    const risposta = risposte.shift();
    return risposta ? { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId, proposte: { corpo: null, mente: risposta, spirituale: null } }) } : { ok: false, status: 502 };
  });
  globalThis.fetch = rete as unknown as typeof fetch;
  return rete;
}
const personali = (rete: jest.Mock) => rete.mock.calls.map(([, init]) => JSON.parse(init.body)).filter(r => r.tipo === 'sintonia');
async function conferma() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Conferma la sintonia' })).toBeEnabled());
  await fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
  await fireEvent.press(screen.getByRole('tab', { name: 'Mente' }));
}
beforeEach(() => { svuota(); jest.clearAllMocks(); });

it('mostra una anteprima locale dichiarata per letture precedenti senza generare una nuova sintesi', async () => {
  const rete = worker();
  const testo = 'Prima frase della lettura. Seconda frase della lettura. Terza frase della lettura.';
  await render(<LetturaOggi lettura={{ testo, locale: true, fonti: [] }} />);
  expect(screen.getByText('Anteprima')).toBeOnTheScreen();
  expect(screen.getByText('Prima frase della lettura. Seconda frase della lettura.')).toBeOnTheScreen();
  expect(screen.queryByText(testo)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Vuoi approfondire?' }));
  expect(screen.getByText(testo)).toBeOnTheScreen();
  expect(rete).not.toHaveBeenCalled();
});

it('ritrova le emozioni finali locali lasciando il consiglio precedente e senza nuova AI', async () => {
  const adesso = new Date(2026, 10, 5, 10);
  const rete = worker({ testo: 'Proposta prima della pratica.', praticaIds: ['beta'] });
  const pagina = await render(<Oggi adesso={adesso} />);
  await screen.findByRole('button', { name: 'Muay Thai' });
  await fireEvent.press(screen.getByRole('button', { name: 'Stato di prova' }));
  await conferma();
  await screen.findByText('Proposta prima della pratica.');
  const chiamate = rete.mock.calls.length;
  const id = await salvaSessione(ferma(avvia(600, adesso.getTime() - 120000), adesso.getTime()), { tipo: 'meditazione', emozioniPrima: [{ id: 'stato-prova', nome: 'Stato di prova' }] });
  if (!id) throw new Error('Sessione di prova non salvata');
  await registraEmozioniFinali(id, [], adesso);
  await pagina.rerender(<Oggi adesso={new Date(adesso.getTime() + 1000)} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Stato di prova' })).toHaveProp('accessibilityState', { selected: false }));
  expect(screen.getByText('Proposta prima della pratica.')).toBeOnTheScreen();
  expect(rete).toHaveBeenCalledTimes(chiamate);
});

it('conserva allenamenti, data e luna nella Home', async () => {
  worker(); await render(<Oggi adesso={lunaPiena} />);
  expect(await screen.findByRole('button', { name: 'Muay Thai' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Sparring' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Yoga in studio' })).toBeOnTheScreen();
  expect(allenamentiDelGiorno).toHaveBeenCalledWith('2024-10-17');
  expect(screen.getByText('giovedì 17 ottobre')).toBeOnTheScreen();
  expect(screen.getByLabelText('15° giorno lunare, luna crescente')).toBeOnTheScreen();
  expect(screen.getByLabelText('Luna crescente')).toBeOnTheScreen();
});
it('alla conferma invia candidate filtrate per ambito e nessuna selezione obbligatoria', async () => {
  const rete = worker({ testo: 'Oggi Beta.', praticaIds: ['beta'] });
  await render(<Oggi adesso={lunaPiena} />); await conferma();
  await screen.findByRole('link', { name: 'Beta' });
  const r = personali(rete)[0];
  expect(r.candidati.mente.map((c: { id: string }) => c.id)).toEqual(['alfa', 'beta', 'delta', 'gamma']);
  expect(r.candidati.corpo).toEqual([]); expect(r.selezioni).toEqual({ stati: [], zone: [] });
});
it('rifiuta ID estranei senza salvarli e permette di riprovare', async () => {
  worker({ testo: 'Una pratica inventata.', praticaIds: ['inventata'] }, { testo: 'Oggi Beta.', praticaIds: ['beta'] });
  await render(<Oggi adesso={lunaPiena} />); await conferma();
  expect(await screen.findByRole('alert')).toHaveTextContent('Le proposte non sono disponibili ora. Le scelte restano qui; puoi confermare di nuovo.');
  expect(screen.queryByText('Una pratica inventata.')).toBeNull(); expect(await leggiSintonia('2024-10-17')).toBeNull();
  await conferma(); expect(await screen.findByRole('link', { name: 'Beta' })).toBeOnTheScreen();
});
it('il nome della pratica e la sua azione aprono la scheda dell’Archivio', async () => {
  const push = jest.fn(); (useRouter as jest.Mock).mockReturnValue({ push });
  worker({ testo: 'Oggi Beta.', praticaIds: ['beta'] });
  await render(<Oggi adesso={lunaPiena} />); await conferma();
  await fireEvent.press(await screen.findByRole('link', { name: 'Beta' }));
  expect(push).toHaveBeenCalledWith({ pathname: '/archivio', params: { scheda: 'beta' } });
});
it('mantiene l’espansione del paragrafo lungo nella proposta', async () => {
  worker({ testo: 'Oggi Beta, in un paragrafo lungo.', praticaIds: ['beta'] });
  await render(<Oggi adesso={new Date(2024, 9, 25, 12)} />); await conferma();
  await screen.findByRole('link', { name: 'Beta' });
  await fireEvent(screen.getByTestId('testo-espandibile'), 'textLayout', { nativeEvent: { lines: Array.from({ length: 7 }, () => ({ text: 'riga' })) } });
  await fireEvent.press(screen.getByRole('button', { name: 'il resto…' }));
  expect(screen.queryByRole('button', { name: 'il resto…' })).toBeNull();
});
it('mostra solo etichette approvate e il tocco attende la conferma conservando la proposta precedente', async () => {
  const rete = worker({ testo: 'Prima proposta.', praticaIds: ['alfa'] }, { testo: 'Con lo stato, Delta.', praticaIds: ['delta'] });
  await render(<Oggi adesso={lunaPiena} />); await conferma(); await screen.findByText('Prima proposta.');
  expect(screen.queryByText('Dove lo sento')).toBeNull(); expect(screen.queryByText('Zona da verificare')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Stato di prova' }));
  expect(screen.getByText('Riferito alla sintonia precedente')).toBeOnTheScreen(); expect(personali(rete)).toHaveLength(1);
  await conferma(); expect(await screen.findByRole('link', { name: 'Delta' })).toBeOnTheScreen();
  expect(personali(rete)[1].selezioni.stati).toEqual([{ id: 'stato-prova', nome: 'Stato di prova' }]);
  expect(personali(rete)[1].candidati.mente[0].id).toBe('delta');
});
it('il ritorno sulla tab nello stesso giorno e il cambio ambito non generano consigli', async () => {
  const rete = worker({ testo: 'Prima proposta.', praticaIds: ['beta'] });
  const oggi = await render(<Oggi adesso={new Date(2024, 9, 25, 9)} />); await conferma(); await screen.findByText('Prima proposta.');
  await oggi.rerender(<Oggi adesso={new Date(2024, 9, 25, 9, 1)} />);
  await fireEvent.press(screen.getByRole('tab', { name: 'Corpo' })); await fireEvent.press(screen.getByRole('tab', { name: 'Mente' }));
  expect(await screen.findByText('Prima proposta.')).toBeOnTheScreen(); expect(personali(rete)).toHaveLength(1);
});
it('la sera conserva il giorno lunare letto al mattino', async () => {
  worker(); await render(<Oggi adesso={new Date(2024, 9, 17, 23)} />);
  expect(screen.getByLabelText('15° giorno lunare, luna crescente')).toBeOnTheScreen();
});
it('conserva le finestre dello sguardo e della semina', async () => {
  worker(); const prima = await render(<Oggi adesso={lunaPiena} />);
  expect(await screen.findByText('Osservazione della luna piena.')).toBeOnTheScreen(); expect(screen.queryByText('Luna nuova, la semina')).toBeNull(); await prima.unmount();
  await render(<Oggi adesso={new Date(2024, 9, 3, 12)} />);
  expect(await screen.findByText('Luna nuova, la semina')).toBeOnTheScreen(); expect(screen.queryByText('Luna piena, lo sguardo')).toBeNull();
});
it('la chiamata principale apre la Pratica anche senza preset recenti', async () => {
  const push = jest.fn(); (useRouter as jest.Mock).mockReturnValue({ push }); worker();
  await render(<Oggi adesso={lunaPiena} />); await fireEvent.press(screen.getByRole('button', { name: 'Inizia la pratica' }));
  expect(push).toHaveBeenCalledWith('/pratica');
});

it('mostra la sintesi, espande lettura e fonti senza rete e permette di richiuderle', async () => {
  const apri = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  globalThis.fetch = jest.fn(async (_url, init) => {
    const r = JSON.parse(init!.body as string);
    return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', sintesi: 'La sintesi della giornata. Un piccolo paragrafo.', testo: 'Lettura con fonti.', fonteIds: r.fatti.map((f: { id: string }) => f.id) }) } as Response;
  });
  await render(<Oggi adesso={new Date(2026, 10, 2, 9)} />);
  await screen.findByText('La sintesi della giornata. Un piccolo paragrafo.');
  expect(screen.queryByText('Lettura con fonti.')).toBeNull();
  expect(screen.queryByText('Fonte 1')).toBeNull();
  const richieste = (globalThis.fetch as jest.Mock).mock.calls.length;
  await fireEvent.press(screen.getByRole('button', { name: 'Vuoi approfondire?' }));
  expect(screen.getByRole('button', { name: 'Chiudi approfondimento' })).toHaveProp('accessibilityState', { expanded: true });
  expect(screen.getByText('Lettura con fonti.')).toBeOnTheScreen();
  expect(screen.queryByText('Fonte della lettura')).toBeNull();
  expect(screen.getByText('Fonte 1')).toBeOnTheScreen();
  expect(screen.getByText('Fonte 2')).toBeOnTheScreen();
  expect(screen.queryByText('Fonte 3')).toBeNull();
  await fireEvent.press(screen.getByText('Fonte 1'));
  expect(apri).toHaveBeenCalledWith('https://github.com/cosinekitty/astronomy');
  await fireEvent.press(screen.getByRole('button', { name: 'Chiudi approfondimento' }));
  expect(screen.queryByText('Lettura con fonti.')).toBeNull();
  expect(screen.queryByText('Fonte 1')).toBeNull();
  expect((globalThis.fetch as jest.Mock).mock.calls).toHaveLength(richieste);
});
