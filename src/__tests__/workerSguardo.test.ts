import { chiediSguardo, RichiestaSguardo } from '../lib/worker';

const richiesta: RichiestaSguardo = {
  tipo: 'sguardo',
  oggi: {
    data: '2026-11-24', ora: 'mattina', luna: { fase: 'crescente', giornoLunare: 15 },
    giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false
  },
  periodo: { squilibri: [], minutiPerTipo: { pranayama: 40 }, allenamenti: { muay_thai: 1, sparring: 0 } }
};

function rispondeCon(body: unknown, status = 200) {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }) as jest.Mock;
}

describe('chiediSguardo', () => {
  it('manda tipo sguardo e restituisce osservazione e domanda', async () => {
    rispondeCon({ osservazione: 'Un\'osservazione.', domanda: 'Una domanda?' });
    expect(await chiediSguardo(richiesta)).toEqual({ osservazione: 'Un\'osservazione.', domanda: 'Una domanda?' });
    const [url, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(url).toMatch(/\/consiglio$/);
    expect(JSON.parse(init.body)).toEqual(richiesta);
  });

  it.each([
    ['un errore del Worker', () => rispondeCon({}, 502)],
    ['il limite giornaliero', () => rispondeCon({}, 429)],
    ['una risposta senza domanda', () => rispondeCon({ osservazione: 'x' })],
    ['la rete giù', () => (globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as jest.Mock)]
  ])('con %s non restituisce nulla', async (_, prepara) => {
    prepara();
    expect(await chiediSguardo(richiesta)).toBeNull();
  });
});
