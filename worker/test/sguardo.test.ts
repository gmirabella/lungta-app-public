import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { Env } from '../src/index';
import { PROMPT_SGUARDO, SYSTEM_PROMPT } from '../src/prompt';

function kvFinto(): KVNamespace {
  const dati = new Map<string, string>();
  return {
    get: async (k: string) => dati.get(k) ?? null,
    put: async (k: string, v: string) => {
      dati.set(k, v);
    }
  } as unknown as KVNamespace;
}

const ambiente = (): Env => ({ LUNGTA_KEY: 'segreto-di-test', OPENROUTER_API_KEY: 'chiave-finta', MODELLO: 'modello/finto', LIMITI: kvFinto() });

const corpoSguardo = {
  tipo: 'sguardo',
  oggi: { data: '2026-11-24', ora: 'mattina', luna: { fase: 'crescente', giornoLunare: 15 }, giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false },
  periodo: {
    semina: { tema: 'radicamento' },
    squilibri: [],
    minutiPerTipo: { pranayama: 40 },
    allenamenti: { muay_thai: 2, sparring: 0 }
  }
};

function richiesta(corpo: unknown) {
  return new Request('https://worker.test/consiglio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Lungta-Key': 'segreto-di-test' },
    body: JSON.stringify(corpo)
  });
}

function llmRisponde(contenuto: unknown) {
  const llm = vi.fn().mockImplementation(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: typeof contenuto === 'string' ? contenuto : JSON.stringify(contenuto) } }] }))
  );
  vi.stubGlobal('fetch', llm);
  return llm;
}

afterEach(() => vi.unstubAllGlobals());

describe('POST /consiglio con tipo sguardo', () => {
  it('senza candidate chiede all\'LLM con il prompt dello sguardo e restituisce osservazione e domanda', async () => {
    const llm = llmRisponde({ osservazione: 'Nella prima metà del mese…', domanda: 'Che cosa resta del radicamento?' });
    const risposta = await worker.fetch(richiesta({ ...corpoSguardo, nome: 'Nome Utente' }), ambiente());
    expect(risposta.status).toBe(200);
    expect(await risposta.json()).toEqual({ osservazione: 'Nella prima metà del mese…', domanda: 'Che cosa resta del radicamento?' });
    const inviato = JSON.parse(llm.mock.calls[0][1].body);
    expect(inviato.messages[0].content).toBe(PROMPT_SGUARDO);
    const utente = JSON.parse(inviato.messages[1].content);
    expect(Object.keys(utente).sort()).toEqual(['oggi', 'periodo', 'tipo']);
  });

  it.each([
    ['senza domanda', { osservazione: 'x' }],
    ['con osservazione vuota', { osservazione: ' ', domanda: 'y?' }],
    ['non JSON', 'Ecco lo sguardo']
  ])('risponde 502 con una risposta %s', async (_, contenuto) => {
    llmRisponde(contenuto);
    expect((await worker.fetch(richiesta(corpoSguardo), ambiente())).status).toBe(502);
  });

  it('oltre il limite giornaliero risponde 429 anche allo sguardo, senza chiamare l\'LLM', async () => {
    const llm = llmRisponde({ osservazione: 'O.', domanda: 'D?' });
    const env = ambiente();
    for (let i = 0; i < 30; i++) await worker.fetch(richiesta(corpoSguardo), env);
    expect((await worker.fetch(richiesta(corpoSguardo), env)).status).toBe(429);
    expect(llm).toHaveBeenCalledTimes(30);
  });

  it('risponde 400 senza periodo, senza chiamare l\'LLM', async () => {
    const llm = vi.fn();
    vi.stubGlobal('fetch', llm);
    expect((await worker.fetch(richiesta({ ...corpoSguardo, periodo: undefined }), ambiente())).status).toBe(400);
    expect(llm).not.toHaveBeenCalled();
  });

  it('il prompt dello sguardo chiede osservazione e domanda dai soli dati, senza imperativi né nome', () => {
    expect(PROMPT_SGUARDO).not.toMatch(/\/Users\/|@(?:gmail|outlook)\.com/i);
    expect(PROMPT_SGUARDO).toContain('prima metà del mese lunare');
    expect(PROMPT_SGUARDO).toContain('"osservazione"');
    expect(PROMPT_SGUARDO).toContain('"domanda"');
    expect(PROMPT_SGUARDO).toContain('Mai imperativi');
    expect(PROMPT_SGUARDO).toContain('semina');
    expect(PROMPT_SGUARDO).toContain('squilibri');
  });

  it('i due prompt sanno che temaCorsoYoga è il tema del corso dell\'utente, da intrecciare se c\'è', () => {
    for (const p of [PROMPT_SGUARDO, SYSTEM_PROMPT]) {
      expect(p).toContain('"temaCorsoYoga"');
      expect(p).toContain('tema del corso di yoga che l\'utente segue');
    }
  });

  it('il prompt chiede un paragrafo di spiritualità incarnata di circa 80-130 parole, poi una domanda aperta', () => {
    expect(PROMPT_SGUARDO).toContain('80-130 parole');
    expect(PROMPT_SGUARDO).toContain('spiritualità incarnata');
    expect(PROMPT_SGUARDO).toContain('una domanda aperta');
    expect(PROMPT_SGUARDO).toContain('Sai che…');
    expect(PROMPT_SGUARDO).not.toContain('quattro righe');
  });
});
