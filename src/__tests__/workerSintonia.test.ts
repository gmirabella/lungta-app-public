import * as SecureStore from 'expo-secure-store';
import { CHIAVE_WORKER } from '../lib/worker';
import { chiediLetturaGiorno, chiediSintonia, RichiestaSintonia, RispostaSintonia } from '../lib/workerSintonia';
const candidata = (id: string) => ({ id, nome: id, tradizione: 'NgalSo', tipo: 'meditazione', punteggio: 1, fonte: 'fonte' });
const richiesta: RichiestaSintonia = {
  versione: 2, tipo: 'sintonia', confermaId: 'c1',
  contesto: { oggi: { data: '2026-11-01', ora: 'mattina', luna: { fase: 'calante', giornoLunare: 21 }, giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false }, periodo: { squilibri: [], minutiPerTipo: {}, allenamenti: {} } },
  selezioni: { stati: [], zone: [] }, candidati: { corpo: [candidata('a')], mente: [], spirituale: [candidata('a')] }
};
const risposta: RispostaSintonia = { versione: 2, tipo: 'sintonia', confermaId: 'c1', proposte: { corpo: { testo: 'Corpo', praticaIds: ['a'] }, mente: null, spirituale: { testo: 'Pratica', praticaIds: ['a'] } } };
function rete(body: unknown = risposta, status = 200) {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
}
afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });
it('invia la conferma con la chiave salvata e restituisce le tre proposte senza aggiungere dati', async () => {
  (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('segreto');
  rete();
  expect(await chiediSintonia(richiesta)).toEqual({ risposta });
  expect(SecureStore.getItemAsync).toHaveBeenCalledWith(CHIAVE_WORKER);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  const [url, opzioni] = (globalThis.fetch as jest.Mock).mock.calls[0];
  expect(url).toMatch(/\/consiglio$/);
  expect(opzioni.headers['X-Lungta-Key']).toBe('segreto');
  expect(JSON.parse(opzioni.body)).toEqual(richiesta);
});

it.each([
  { ...risposta, confermaId: 'altra-conferma' },
  { ...risposta, versione: 1 },
  { ...risposta, tipo: 'giornaliero' },
  { ...risposta, proposte: { ...risposta.proposte, corpo: { testo: 'x', praticaIds: ['inventato'] } } },
  { ...risposta, proposte: { ...risposta.proposte, corpo: { testo: 'x', praticaIds: ['a', 'a'] } } },
  { ...risposta, proposte: { ...risposta.proposte, mente: { testo: 'x', praticaIds: ['a'] } } },
  { ...risposta, proposte: { ...risposta.proposte, spirituale: null } },
  { ...risposta, proposte: { ...risposta.proposte, corpo: { testo: ' ', praticaIds: ['a'] } } },
  null
])('rifiuta una risposta non conforme alla conferma e alle candidate: %j', async body => {
  rete(body);
  expect(await chiediSintonia(richiesta)).toEqual({ risposta: null, errore: 'servizio' });
});

it.each([429, 401, 502])('restituisce un errore esplicito senza ripiego AI per HTTP %i', async status => {
  rete(risposta, status);
  expect(await chiediSintonia(richiesta)).toEqual({ risposta: null, errore: status === 429 ? 'limite' : 'servizio' });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

it('interrompe la richiesta dopo 30 secondi e restituisce servizio, senza retry', async () => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn().mockImplementation((_url, opzioni) => new Promise((_resolve, reject) => opzioni.signal?.addEventListener('abort', () => reject(new Error('timeout')))));
  const risultato = chiediSintonia(richiesta);
  await jest.advanceTimersByTimeAsync(29_999);
  let conclusa = false;
  void risultato.then(() => { conclusa = true; });
  await Promise.resolve();
  expect(conclusa).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  expect((globalThis.fetch as jest.Mock).mock.calls[0][1].signal?.aborted).toBe(true);
  await expect(risultato).resolves.toEqual({ risposta: null, errore: 'servizio' });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it('con candidate tutte vuote restituisce una risposta locale senza rete né credenziali', async () => {
  rete();
  const vuota = { ...richiesta, candidati: { corpo: [], mente: [], spirituale: [] } };
  expect(await chiediSintonia(vuota)).toEqual({ risposta: { versione: 2, tipo: 'sintonia', confermaId: 'c1', proposte: { corpo: null, mente: null, spirituale: null } } });
  expect(globalThis.fetch).not.toHaveBeenCalled();
  expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
});

const pubblica = { versione: 2 as const, tipo: 'lettura_giorno' as const, giornoLocale: '2026-11-01', fuso: 'Europe/Rome', fatti: [{ id: 'luna', testo: 'La luna è calante.', fonte: 'https://github.com/cosinekitty/astronomy' }] };
it('ottiene una lettura del giorno distinta dalla sintonia con solo fatti pubblici e fonti citate', async () => {
  const body = { versione: 2, tipo: 'lettura_giorno', testo: 'La luna cala.', fonteIds: ['luna'] };
  rete(body);
  expect(await chiediLetturaGiorno(pubblica)).toEqual(body);
  expect(JSON.parse((globalThis.fetch as jest.Mock).mock.calls[0][1].body)).toEqual(pubblica);
});

it.each([
  null, '', '  ', 7, {}, 'x'.repeat(601), 'L’elongazione è 277.8°.'
])('scarta una sintesi fuori contratto: %j', async sintesi => {
  rete({ versione: 2, tipo: 'lettura_giorno', testo: 'La luna cala.', fonteIds: ['luna'], sintesi });
  expect(await chiediLetturaGiorno(pubblica)).toBeNull();
});

it('conserva una sintesi al limite di 600 caratteri', async () => {
  const sintesi = `${'a'.repeat(599)}.`;
  rete({ versione: 2, tipo: 'lettura_giorno', testo: 'La luna cala.', fonteIds: ['luna'], sintesi });
  expect(await chiediLetturaGiorno(pubblica)).toMatchObject({ sintesi });
});

it.each([
  { versione: 1, tipo: 'lettura_giorno', testo: 'x', fonteIds: ['luna'] },
  { versione: 2, tipo: 'sintonia', testo: 'x', fonteIds: ['luna'] },
  { versione: 2, tipo: 'lettura_giorno', testo: ' ', fonteIds: ['luna'] },
  { versione: 2, tipo: 'lettura_giorno', testo: 'x', fonteIds: [] },
  { versione: 2, tipo: 'lettura_giorno', testo: 'x', fonteIds: ['inventata'] }
])('scarta letture senza fonti attribuibili o fuori contratto: %j', async body => {
  rete(body);
  expect(await chiediLetturaGiorno(pubblica)).toBeNull();
});

it('non propaga errori di rete o JSON e non riprova automaticamente', async () => {
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  expect(await chiediSintonia(richiesta)).toEqual({ risposta: null, errore: 'servizio' });
  expect(await chiediLetturaGiorno(pubblica)).toBeNull();
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => { throw new Error('JSON invalido'); } });
  expect(await chiediSintonia(richiesta)).toEqual({ risposta: null, errore: 'servizio' });
  expect(await chiediLetturaGiorno(pubblica)).toBeNull();
});
