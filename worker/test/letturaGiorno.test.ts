import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { Env } from '../src/index';
const corpo = { versione: 2, tipo: 'lettura_giorno', giornoLocale: '2026-11-01', fuso: 'Europe/Rome', fatti: [{ id: 'luna', testo: 'La luna è calante.', fonte: 'https://github.com/cosinekitty/astronomy' }] };
const risposta = { testo: 'La luna cala: puoi lasciare spazio a ciò che conta.', fonteIds: ['luna'] };
function ambiente(): Env { return { LUNGTA_KEY: 'test', OPENROUTER_API_KEY: 'llm', MODELLO: 'modello', LIMITI: { get: async () => null, put: async () => {} } as unknown as KVNamespace }; }
const richiesta = (dati: unknown = corpo) => new Request('https://worker.test/consiglio', { method: 'POST', headers: { 'X-Lungta-Key': 'test' }, body: JSON.stringify(dati) });
function modello(dati: unknown = risposta) {
  const llm = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(dati) } }] })));
  vi.stubGlobal('fetch', llm); return llm;
}
afterEach(() => vi.unstubAllGlobals());
it('genera una lettura pubblica e inoltra esclusivamente i fatti del contratto', async () => {
  const llm = modello();
  const r = await worker.fetch(richiesta({ ...corpo, ciclo: 'privato', fatti: [{ ...corpo.fatti[0], note: 'privato' }] }), ambiente());
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ versione: 2, tipo: 'lettura_giorno', ...risposta });
  expect(llm).toHaveBeenCalledTimes(1);
  expect(JSON.parse(JSON.parse(llm.mock.calls[0][1].body).messages[1].content)).toEqual(corpo);
});

it('restituisce sintesi e lettura nella stessa chiamata con la voce contemplativa di Lung-ta', async () => {
  const sintesi = 'La Luna è calante. La lettura di oggi parte da questo passaggio del cielo.';
  const llm = modello({ ...risposta, sintesi });
  const r = await worker.fetch(richiesta(), ambiente());
  expect(await r.json()).toEqual({ versione: 2, tipo: 'lettura_giorno', ...risposta, sintesi });
  expect(llm).toHaveBeenCalledTimes(1);
  const prompt: string = JSON.parse(llm.mock.calls[0][1].body).messages[0].content;
  expect(prompt).toContain('"sintesi"');
  expect(prompt).toMatch(/2-3 frasi/);
  expect(prompt).toMatch(/calda, contemplativa e concreta/);
  expect(prompt).toContain('PERTINENZA QUOTIDIANA');
});

it.each([null, '', '  ', 7, {}, 'x'.repeat(601), 'L’elongazione è 277.8°.'])('scarta una sintesi non valida: %j', async sintesi => {
  modello({ ...risposta, sintesi });
  expect((await worker.fetch(richiesta(), ambiente())).status).toBe(502);
});

it('accetta una sintesi al limite di 600 caratteri', async () => {
  const sintesi = `${'a'.repeat(599)}.`;
  modello({ ...risposta, sintesi });
  const r = await worker.fetch(richiesta(), ambiente());
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ sintesi });
});

it('scarta una risposta che riversa misure tecniche nel testo destinato alla persona', async () => {
  modello({ testo: 'A mezzogiorno locale l’elongazione Luna-Sole è 277.8°.', fonteIds: ['luna'] });
  expect((await worker.fetch(richiesta(), ambiente())).status).toBe(502);
});

it.each([
  { testo: 'Testo', fonteIds: ['inventata'] },
  { testo: ' ', fonteIds: ['luna'] },
  { testo: 'Testo', fonteIds: [] },
  { testo: 'Testo', fonteIds: 'luna' },
  null
])('scarta una lettura senza testo o con fonti non attribuibili ai fatti: %j', async dati => {
  modello(dati);
  expect((await worker.fetch(richiesta(), ambiente())).status).toBe(502);
});

describe('eventi dei calendari', () => {
  const evento = {
    id: 'tibetano_phugpa:lhabab-duchen:2026-9', testo: 'Lhabab Düchen (Tibetano (Phugpa))', fonte: 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf',
    sistema: 'tibetano_phugpa', titolo: 'Lhabab Düchen', convenzione: 'Calendario Phugpa, 9° mese, giorno 22.',
    significato: 'Uno dei quattro grandi Düchen.', fonteSignificato: 'https://v2.songtsen.org/chanteloube/EN/special_practice_days.php'
  };
  const conEvento = { ...corpo, fatti: [...corpo.fatti, evento] };

  it('inoltra al modello i soli campi dell’elenco chiuso', async () => {
    const llm = modello();
    const r = await worker.fetch(richiesta({ ...conEvento, fatti: [corpo.fatti[0], { ...evento, ciclo: 'privato' }] }), ambiente());
    expect(r.status).toBe(200);
    expect(JSON.parse(JSON.parse(llm.mock.calls[0][1].body).messages[1].content)).toEqual(conEvento);
  });

  it.each([
    ['sistema sconosciuto', { ...evento, sistema: 'inventato' }],
    ['titolo troppo lungo', { ...evento, titolo: 'x'.repeat(601) }],
    ['significato troppo lungo', { ...evento, significato: 'x'.repeat(601) }],
    ['fonte non https', { ...evento, fonte: 'http://esempio.it' }],
    ['fonte del significato non https', { ...evento, fonteSignificato: 'javascript:alert(1)' }],
    ['campo facoltativo non stringa', { ...evento, convenzione: 3 }]
  ])('rifiuta un fatto con %s', async (_nome, fatto) => {
    const llm = modello();
    expect((await worker.fetch(richiesta({ ...corpo, fatti: [fatto] }), ambiente())).status).toBe(400);
    expect(llm).not.toHaveBeenCalled();
  });

  it('rifiuta troppi fatti', async () => {
    const llm = modello();
    const fatti = Array.from({ length: 41 }, (_, i) => ({ ...evento, id: `e${i}` }));
    expect((await worker.fetch(richiesta({ ...corpo, fatti }), ambiente())).status).toBe(400);
    expect(llm).not.toHaveBeenCalled();
  });

  it('il prompt limita il modello agli eventi ricevuti, con il loro sistema e senza significati aggiunti', async () => {
    const llm = modello();
    await worker.fetch(richiesta(conEvento), ambiente());
    const prompt: string = JSON.parse(llm.mock.calls[0][1].body).messages[0].content;
    expect(prompt).toMatch(/solo degli eventi ricevuti/);
    expect(prompt).toMatch(/cita il sistema/i);
    expect(prompt).toMatch(/nessun significato oltre a quello ricevuto/i);
    expect(prompt).toContain('Mai imperativi');
  });
});
