import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { Env } from '../src/index';

// Il prompt di sistema effettivamente inviato al modello, per i contratti v2.
const candidata = { id: 'a', nome: 'a', tradizione: 'NgalSo', tipo: 'meditazione', punteggio: 1, fonte: 'Fonte verificata' };
const sintonia = {
  versione: 2, tipo: 'sintonia', confermaId: 'conferma-1',
  contesto: {
    oggi: { data: '2026-11-01', ora: 'mattina', luna: { fase: 'calante', giornoLunare: 21 }, giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false },
    periodo: { squilibri: [], minutiPerTipo: {}, allenamenti: {} }
  },
  selezioni: { stati: [], zone: [] },
  candidati: { corpo: [candidata], mente: [], spirituale: [] }
};
const lettura = { versione: 2, tipo: 'lettura_giorno', giornoLocale: '2026-11-01', fuso: 'Europe/Rome',
  fatti: [{ id: 'luna', testo: 'La luna è calante.', fonte: 'https://github.com/cosinekitty/astronomy' }] };
const risposte: Record<string, unknown> = {
  sintonia: { proposte: { corpo: { testo: 'Una pratica breve.', praticaIds: ['a'] }, mente: null, spirituale: null } },
  lettura_giorno: { testo: 'La luna cala.', fonteIds: ['luna'] }
};
function ambiente(): Env {
  return { LUNGTA_KEY: 'test', OPENROUTER_API_KEY: 'llm', MODELLO: 'modello',
    LIMITI: { get: async () => null, put: async () => {} } as unknown as KVNamespace };
}
async function promptInviato(corpo: { tipo: string }): Promise<string> {
  const llm = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(risposte[corpo.tipo]) } }] })));
  vi.stubGlobal('fetch', llm);
  const r = await worker.fetch(new Request('https://worker.test/consiglio', { method: 'POST', headers: { 'X-Lungta-Key': 'test' }, body: JSON.stringify(corpo) }), ambiente());
  expect(r.status).toBe(200);
  return JSON.parse(llm.mock.calls[0][1].body).messages[0].content;
}
afterEach(() => vi.unstubAllGlobals());

describe.each([['sintonia', sintonia], ['lettura del giorno', lettura]])('il prompt di %s porta le regole di tono', (_nome, corpo) => {
  it('niente imperativi, motivazione, new age, manifestazione o linguaggio terapeutico', async () => {
    const prompt = await promptInviato(corpo);
    expect(prompt).toContain('Mai imperativi');
    expect(prompt).toMatch(/frasi motivazionali/);
    expect(prompt).toMatch(/new age/i);
    expect(prompt).toContain('"manifestazione"');
    expect(prompt).toMatch(/linguaggio terapeutico/);
  });
  it('cornice NgalSo, tradizioni distinte, nessuna invenzione e niente vita personale', async () => {
    const prompt = await promptInviato(corpo);
    expect(prompt).toContain('NgalSo');
    if (corpo.tipo === 'sintonia') expect(prompt).toContain('Sai che…');
    else {
      expect(prompt).toContain('priorità alla cornice tibetana NgalSo');
      expect(prompt).toContain('100-160 parole');
      expect(prompt).toContain('Non riportare gradi');
      expect(prompt).toContain('posizione non significa ingresso');
      expect(prompt).not.toContain('solo come nota "Sai che…"');
    }
    expect(prompt).toContain('Non inventare pratiche, mantra, divinità, date, attributi o fonti');
    expect(prompt).toContain('vita personale');
    expect(prompt).toMatch(/spiritualità incarnata/);
  });
});
