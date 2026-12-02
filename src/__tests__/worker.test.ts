import * as SecureStore from 'expo-secure-store';
import { CHIAVE_WORKER, chiediConsiglio, RichiestaConsiglio } from '../lib/worker';

const candidata = (id: string, nome: string) => ({
  id, nome, tradizione: 'yoga', tipo: 'pranayama', durataMin: 5, durataMax: 10, punteggio: 1, fonte: 'test'
});

const richiesta: RichiestaConsiglio = {
  oggi: {
    data: '2024-10-17', ora: 'mattina', luna: { fase: 'crescente', giornoLunare: 15 },
    giornoSpeciale: null, puntoSolare: null, qualitaCiclo: null, navaratri: false
  },
  periodo: { squilibri: [], minutiPerTipo: {}, allenamenti: {} },
  candidati: [candidata('a', 'Alfa'), candidata('b', 'Beta'), candidata('c', 'Gamma'), candidata('d', 'Delta')]
};

function rispondeCon(body: unknown, status = 200) {
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }) as jest.Mock;
}

describe('chiediConsiglio', () => {
  it('restituisce il testo del Worker quando cita solo candidate', async () => {
    rispondeCon({ testo: 'Testo del Worker', praticaIds: ['a', 'c'] });
    expect(await chiediConsiglio(richiesta)).toEqual({ testo: 'Testo del Worker', praticaIds: ['a', 'c'], ripiego: false });
  });

  it('scarta tutta la risposta se cita anche un solo id fuori dalle candidate', async () => {
    rispondeCon({ testo: 'Testo', praticaIds: ['a', 'inventato'] });
    const r = await chiediConsiglio(richiesta);
    expect(r.ripiego).toBe(true);
    expect(r.praticaIds).toEqual(['a', 'b', 'c']);
  });

  it('il ripiego mostra solo i nomi delle prime tre candidate, senza motivazione', async () => {
    rispondeCon({}, 502);
    expect(await chiediConsiglio(richiesta)).toEqual({ testo: 'Alfa · Beta · Gamma', praticaIds: ['a', 'b', 'c'], ripiego: true });
  });

  it.each([
    ['risposta senza testo', { praticaIds: ['a'] }],
    ['praticaIds non è una lista', { testo: 'x', praticaIds: 'a' }],
    ['nessuna pratica citata', { testo: 'x', praticaIds: [] }],
    ['più di tre pratiche citate', { testo: 'x', praticaIds: ['a', 'b', 'c', 'd'] }]
  ])('usa il ripiego con %s', async (_, body) => {
    rispondeCon(body);
    expect((await chiediConsiglio(richiesta)).ripiego).toBe(true);
  });

  it('con il limite giornaliero (429) usa il ripiego e lo segnala', async () => {
    rispondeCon({}, 429);
    expect(await chiediConsiglio(richiesta)).toEqual({ testo: 'Alfa · Beta · Gamma', praticaIds: ['a', 'b', 'c'], ripiego: true, limite: true });
  });

  it('usa il ripiego se la rete fallisce', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as jest.Mock;
    expect((await chiediConsiglio(richiesta)).ripiego).toBe(true);
  });

  it('manda la chiave salvata in expo-secure-store nell\'header X-Lungta-Key', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('chiave-salvata');
    rispondeCon({ testo: 'x', praticaIds: ['a'] });
    await chiediConsiglio(richiesta);
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith(CHIAVE_WORKER);
    const [, init] = (globalThis.fetch as jest.Mock).mock.calls[0];
    expect(init.headers['X-Lungta-Key']).toBe('chiave-salvata');
  });
});
