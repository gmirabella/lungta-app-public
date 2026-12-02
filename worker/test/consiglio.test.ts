import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { Env } from '../src/index';
import { SYSTEM_PROMPT } from '../src/prompt';

function kvFinto(): KVNamespace {
  const dati = new Map<string, string>();
  return {
    get: async (k: string) => dati.get(k) ?? null,
    put: async (k: string, v: string) => {
      dati.set(k, v);
    }
  } as unknown as KVNamespace;
}

function ambiente(extra: Partial<Env> = {}): Env {
  return { LUNGTA_KEY: 'segreto-di-test', OPENROUTER_API_KEY: 'chiave-finta', MODELLO: 'modello/finto', LIMITI: kvFinto(), ...extra };
}

const corpoValido = {
  oggi: {
    data: '2026-10-29', ora: 'mattina', luna: { fase: 'calante', giornoLunare: 19 },
    giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false
  },
  periodo: { squilibri: [], minutiPerTipo: {}, allenamenti: {} },
  candidati: [
    { id: 'nadi-shodhana', nome: 'Nāḍī śodhana', tradizione: 'yoga', tipo: 'pranayama', durataMin: 5, durataMax: 10, punteggio: 1, fonte: 'MDNIY' }
  ]
};

function richiesta(corpo: unknown = corpoValido, chiave = 'segreto-di-test') {
  return new Request('https://worker.test/consiglio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lungta-Key': chiave },
    body: JSON.stringify(corpo)
  });
}

function openRouterRisponde(contenuto: string, status = 200) {
  const llm = vi.fn().mockImplementation(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: contenuto } }] }), { status })
  );
  vi.stubGlobal('fetch', llm);
  return llm;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('instradamento', () => {
  it.each([
    ['GET /consiglio', 'GET', '/consiglio'],
    ['POST /altro', 'POST', '/altro']
  ])('risponde 404 a %s', async (_, metodo, percorso) => {
    const req = new Request(`https://worker.test${percorso}`, { method: metodo, headers: { 'X-Lungta-Key': 'segreto-di-test' } });
    expect((await worker.fetch(req, ambiente())).status).toBe(404);
  });
});

describe('POST /consiglio', () => {
  it('rifiuta con 401 una chiave diversa dal segreto', async () => {
    const risposta = await worker.fetch(richiesta(corpoValido, 'sbagliata'), ambiente());
    expect(risposta.status).toBe(401);
  });

  it.each([
    ['JSON non leggibile', '{non è json'],
    ['senza candidati', { ...corpoValido, candidati: undefined }],
    ['con candidati vuoti', { ...corpoValido, candidati: [] }],
    ['candidata senza id', { ...corpoValido, candidati: [{ nome: 'x' }] }],
    ['senza oggi', { ...corpoValido, oggi: undefined }]
  ])('risponde 400 a un corpo %s, senza chiamare l\'LLM', async (_, corpo) => {
    const llm = vi.fn();
    vi.stubGlobal('fetch', llm);
    const req = typeof corpo === 'string'
      ? new Request('https://worker.test/consiglio', { method: 'POST', headers: { 'X-Lungta-Key': 'segreto-di-test' }, body: corpo })
      : richiesta(corpo);
    const risposta = await worker.fetch(req, ambiente());
    expect(risposta.status).toBe(400);
    expect(llm).not.toHaveBeenCalled();
  });

  it('chiede a OpenRouter il modello configurato e restituisce testo e praticaIds', async () => {
    const llm = openRouterRisponde(JSON.stringify({ testo: 'Il diciannovesimo giorno calante…', praticaIds: ['nadi-shodhana'] }));
    const risposta = await worker.fetch(richiesta(), ambiente());

    expect(risposta.status).toBe(200);
    expect(await risposta.json()).toEqual({ testo: 'Il diciannovesimo giorno calante…', praticaIds: ['nadi-shodhana'] });

    const [url, init] = llm.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer chiave-finta');
    const inviato = JSON.parse(init.body);
    expect(inviato.model).toBe('modello/finto');
    expect(inviato.messages[0]).toMatchObject({ role: 'system' });
    expect(inviato.messages[0].content).toContain('Scegli solo tra le pratiche');
    expect(JSON.parse(inviato.messages[1].content).candidati[0].id).toBe('nadi-shodhana');
  });

  it('inoltra all\'LLM solo i campi del contratto: un campo in più, come un nome, non parte', async () => {
    const llm = openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: ['nadi-shodhana'] }));
    const corpo = { ...corpoValido, tipo: 'giornaliero', richiesta: { stato: 'Stato di prova' }, nome: 'Nome Utente', note: ['una nota'] };
    await worker.fetch(richiesta(corpo), ambiente());
    const utente = JSON.parse(JSON.parse(llm.mock.calls[0][1].body).messages[1].content);
    expect(Object.keys(utente).sort()).toEqual(['candidati', 'oggi', 'periodo', 'richiesta', 'tipo']);
    expect(JSON.stringify(utente)).not.toContain('Nome Utente');
  });

  it('il prompt di sistema non contiene il nome dell\'utente e porta le regole del PRD', () => {
    expect(SYSTEM_PROMPT).not.toMatch(/\/Users\/|@(?:gmail|outlook)\.com/i);
    expect(SYSTEM_PROMPT).toContain('NgalSo');
    expect(SYSTEM_PROMPT).toContain('Sai che');
    expect(SYSTEM_PROMPT).toContain('"richiesta"');
    expect(SYSTEM_PROMPT).toContain('il nome esatto');
  });

  it('il prompt chiede un paragrafo che intrecci il giorno, i check-in e le tradizioni, non una frase sola', () => {
    expect(SYSTEM_PROMPT).toContain('un paragrafo');
    expect(SYSTEM_PROMPT).not.toContain('Ogni proposta occupa 2-3 righe');
    expect(SYSTEM_PROMPT).toContain('semina');
    expect(SYSTEM_PROMPT).toContain('squilibri');
    expect(SYSTEM_PROMPT).toContain('nel corpo');
  });

  it('risponde 502 se l\'LLM cita un id che non è tra le candidate', async () => {
    openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: ['nadi-shodhana', 'inventata'] }));
    expect((await worker.fetch(richiesta(), ambiente())).status).toBe(502);
  });

  it('risponde 502 se l\'LLM cita più di tre pratiche', async () => {
    const candidati = ['a', 'b', 'c', 'd'].map(id => ({ ...corpoValido.candidati[0], id }));
    openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: ['a', 'b', 'c', 'd'] }));
    expect((await worker.fetch(richiesta({ ...corpoValido, candidati }), ambiente())).status).toBe(502);
  });

  it.each([
    ['contenuto non JSON', () => openRouterRisponde('Ecco il consiglio di oggi')],
    ['testo mancante', () => openRouterRisponde(JSON.stringify({ praticaIds: ['nadi-shodhana'] }))],
    ['praticaIds non lista', () => openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: 'nadi-shodhana' }))],
    ['nessuna pratica citata', () => openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: [] }))],
    ['OpenRouter in errore', () => openRouterRisponde('{}', 500)],
    ['rete giù', () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))]
  ])('risponde 502 con %s', async (_, prepara) => {
    prepara();
    const risposta = await worker.fetch(richiesta(), ambiente());
    expect(risposta.status).toBe(502);
  });

  it('oltre 30 consigli al giorno risponde 429 senza chiamare l\'LLM, e il giorno dopo riparte', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-29T08:00:00Z'));
    const llm = openRouterRisponde(JSON.stringify({ testo: 't', praticaIds: ['nadi-shodhana'] }));
    const env = ambiente();

    for (let i = 0; i < 30; i++) {
      expect((await worker.fetch(richiesta(), env)).status).toBe(200);
    }
    expect((await worker.fetch(richiesta(), env)).status).toBe(429);
    expect(llm).toHaveBeenCalledTimes(30);

    vi.setSystemTime(new Date('2026-10-30T08:00:00Z'));
    expect((await worker.fetch(richiesta(), env)).status).toBe(200);
    vi.useRealTimers();
  });
});
