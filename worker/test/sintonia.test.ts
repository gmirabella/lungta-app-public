import { afterEach, expect, it, vi } from 'vitest';
import worker, { Env } from '../src/index';

const candidata = (id: string) => ({ id, nome: id, tradizione: 'NgalSo', tipo: 'meditazione', punteggio: 1, fonte: 'Fonte verificata' });
const corpo = {
  versione: 2, tipo: 'sintonia', confermaId: 'conferma-1',
  contesto: {
    oggi: { data: '2026-11-01', ora: 'mattina', luna: { fase: 'calante', giornoLunare: 21 }, giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false },
    periodo: { squilibri: [], minutiPerTipo: {}, allenamenti: {} }
  },
  selezioni: { stati: [{ id: 'tesa', nome: 'Tesa' }], zone: [{ id: 'spalle', nome: 'Spalle' }] },
  candidati: { corpo: [candidata('a')], mente: [candidata('b')], spirituale: [candidata('a')] }
};
const proposta = (id: string) => ({ testo: 'Una pratica breve.', praticaIds: [id] });
const proposte = { corpo: proposta('a'), mente: proposta('b'), spirituale: proposta('a') };
function ambiente(): Env {
  const dati = new Map<string, string>();
  return { LUNGTA_KEY: 'test', OPENROUTER_API_KEY: 'llm', MODELLO: 'modello', LIMITI: { get: async (k: string) => dati.get(k) ?? null, put: async (k: string, v: string) => { dati.set(k, v); } } as unknown as KVNamespace };
}
const richiesta = (dati: unknown = corpo) => new Request('https://worker.test/consiglio', { method: 'POST', headers: { 'X-Lungta-Key': 'test', 'Content-Type': 'application/json' }, body: JSON.stringify(dati) });
function modello(dati: unknown = { proposte }) {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(dati) } }] })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}
afterEach(() => vi.unstubAllGlobals());

it('produce tre proposte correlate alla conferma con una sola chiamata e ammette ID candidati in due ambiti', async () => {
  const llm = modello();
  const risposta = await worker.fetch(richiesta(), ambiente());
  expect(risposta.status).toBe(200);
  expect(await risposta.json()).toEqual({ versione: 2, tipo: 'sintonia', confermaId: 'conferma-1', proposte });
  expect(llm).toHaveBeenCalledTimes(1);
  const inviato = JSON.parse(llm.mock.calls[0][1].body);
  expect(JSON.parse(inviato.messages[1].content)).toEqual(corpo);
});

it.each([
  { ...proposte, corpo: proposta('b') },
  { ...proposte, mente: { testo: 'x', praticaIds: ['b', 'b'] } },
  { ...proposte, mente: { testo: ' ', praticaIds: ['b'] } },
  { ...proposte, mente: null },
  { corpo: proposte.corpo, mente: proposte.mente },
  null
])('scarta in blocco una risposta che non rispetta i candidati e lo slot esatto di ciascun ambito: %j', async risultato => {
  modello({ proposte: risultato });
  expect((await worker.fetch(richiesta(), ambiente())).status).toBe(502);
});

it('inoltra solo i campi del contratto, anche dentro contesto, selezioni e candidati', async () => {
  const llm = modello();
  const privati = {
    ...corpo, note: 'privato',
    contesto: { ...corpo.contesto, note: 'privato', oggi: { ...corpo.contesto.oggi, dataCiclo: 'privato', luna: { ...corpo.contesto.oggi.luna, note: 'privato' } }, periodo: { ...corpo.contesto.periodo, diario: 'privato' } },
    selezioni: { ...corpo.selezioni, stati: [{ ...corpo.selezioni.stati[0], note: 'privato' }] },
    candidati: { ...corpo.candidati, corpo: [{ ...corpo.candidati.corpo[0], note: 'privato' }] }
  };
  expect((await worker.fetch(richiesta(privati), ambiente())).status).toBe(200);
  expect(JSON.parse(JSON.parse(llm.mock.calls[0][1].body).messages[1].content)).toEqual(corpo);
});

it.each([
  { ...corpo, versione: 1 },
  { ...corpo, confermaId: '' },
  { ...corpo, contesto: { ...corpo.contesto, oggi: {} } },
  { ...corpo, contesto: { ...corpo.contesto, periodo: { squilibri: [], minutiPerTipo: { yoga: 'nota' }, allenamenti: {} } } },
  { ...corpo, candidati: { ...corpo.candidati, mente: [{ id: 'b', nome: 'Beta' }] } },
  { ...corpo, selezioni: { stati: [{ id: 'a' }], zone: [] } }
])('rifiuta un contratto v2 malformato prima di quota e modello: %j', async dati => {
  const llm = modello();
  const env = ambiente();
  const quota = vi.spyOn(env.LIMITI, 'put');
  expect((await worker.fetch(richiesta(dati), env)).status).toBe(400);
  expect(llm).not.toHaveBeenCalled();
  expect(quota).not.toHaveBeenCalled();
});

it('restituisce tutti gli slot null senza modello né quota quando mancano candidate, anche senza selezioni', async () => {
  const llm = modello();
  const env = ambiente();
  const quota = vi.spyOn(env.LIMITI, 'put');
  const risposta = await worker.fetch(richiesta({ ...corpo, selezioni: { stati: [], zone: [] }, candidati: { corpo: [], mente: [], spirituale: [] } }), env);
  expect(risposta.status).toBe(200);
  expect(await risposta.json()).toEqual({ versione: 2, tipo: 'sintonia', confermaId: corpo.confermaId, proposte: { corpo: null, mente: null, spirituale: null } });
  expect(llm).not.toHaveBeenCalled();
  expect(quota).not.toHaveBeenCalled();
});

it('accetta uno slot null quando solo quell’ambito non ha candidate', async () => {
  modello({ proposte: { ...proposte, mente: null } });
  const r = await worker.fetch(richiesta({ ...corpo, candidati: { ...corpo.candidati, mente: [] } }), ambiente());
  expect(r.status).toBe(200);
  expect((await r.json() as { proposte: unknown }).proposte).toEqual({ ...proposte, mente: null });
});

it('il trentunesimo invio sintonia è limitato prima del modello', async () => {
  const llm = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ proposte }) } }] })));
  vi.stubGlobal('fetch', llm);
  const env = ambiente();
  for (let i = 0; i < 30; i++) expect((await worker.fetch(richiesta(), env)).status).toBe(200);
  expect((await worker.fetch(richiesta(), env)).status).toBe(429);
  expect(llm).toHaveBeenCalledTimes(30);
});
