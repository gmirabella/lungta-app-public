import { calcolaSguardo, DipendenzeSguardo, finestraSguardo, finestraSguardoDi, inizioMeseLunare } from '../lib/sguardo';
import type { RichiestaSguardo } from '../lib/worker';

// Calendario lunare finto: giorno di novembre 2026 → giorno lunare tibetano.
const calendario = (giorni: Record<number, number>) => (d: Date) => giorni[d.getDate()];
const novembre = (g: number) => new Date(2026, 10, g, 10);

describe('finestraSguardo', () => {
  it('apre il giorno 15 e resta aperta tre giorni, poi si chiude', () => {
    const normale = calendario({ 1: 13, 2: 14, 3: 15, 4: 16, 5: 17, 6: 18 });
    expect(finestraSguardo(novembre(2), normale)).toBeNull();
    expect(finestraSguardo(novembre(3), normale)).toEqual({ apertura: '2026-11-03' });
    expect(finestraSguardo(novembre(5), normale)).toEqual({ apertura: '2026-11-03' });
    expect(finestraSguardo(novembre(6), normale)).toBeNull();
  });

  it('con il 15 doppio apre al primo', () => {
    const doppio = calendario({ 1: 14, 2: 15, 3: 15, 4: 16, 5: 17 });
    expect(finestraSguardo(novembre(3), doppio)).toEqual({ apertura: '2026-11-02' });
    expect(finestraSguardo(novembre(5), doppio)).toBeNull();
  });

  it('con il 15 saltato apre il giorno che lo scavalca', () => {
    const saltato = calendario({ 1: 13, 2: 14, 3: 16, 4: 17, 5: 18, 6: 19 });
    expect(finestraSguardo(novembre(3), saltato)).toEqual({ apertura: '2026-11-03' });
    expect(finestraSguardo(novembre(6), saltato)).toBeNull();
  });

  it('il cambio di mese lunare non apre lo sguardo', () => {
    const fineMese = calendario({ 1: 28, 2: 29, 3: 1, 4: 2, 5: 3 });
    for (const g of [3, 4, 5]) expect(finestraSguardo(novembre(g), fineMese)).toBeNull();
  });

  it('con la luna vera apre il 17 ottobre 2024, giorno della luna piena', () => {
    const giorno = (g: number) => new Date(2024, 9, g, 12);
    expect(finestraSguardoDi(giorno(16))).toBeNull();
    expect(finestraSguardoDi(giorno(17))).toEqual({ apertura: '2024-10-17' });
    expect(finestraSguardoDi(giorno(19))).toEqual({ apertura: '2024-10-17' });
    expect(finestraSguardoDi(giorno(20))).toBeNull();
  });
});

describe('inizioMeseLunare', () => {
  it('risale al primo giorno del mese lunare, anche con giorni doppi o saltati', () => {
    const mese = calendario({ 1: 29, 2: 30, 3: 1, 4: 2, 5: 2, 6: 4, 7: 5 });
    expect(inizioMeseLunare(novembre(7), mese)).toEqual(new Date(2026, 10, 3));
  });
});

describe('calcolaSguardo', () => {
  const richiesta = { tipo: 'sguardo' } as RichiestaSguardo;
  function dipendenze(over: Partial<DipendenzeSguardo> = {}): DipendenzeSguardo {
    return {
      leggi: jest.fn().mockResolvedValue(null),
      // salva restituisce lo sguardo rimasto nel database.
      salva: jest.fn(async (_: string, s) => s),
      prepara: jest.fn().mockResolvedValue(richiesta),
      chiedi: jest.fn().mockResolvedValue({ osservazione: 'O.', domanda: 'D?' }),
      ...over
    };
  }

  it('fuori dalla finestra non legge e non chiede nulla', async () => {
    const d = dipendenze();
    expect(await calcolaSguardo(null, d)).toBeNull();
    expect(d.leggi).not.toHaveBeenCalled();
    expect(d.chiedi).not.toHaveBeenCalled();
  });

  it('nella finestra mostra lo sguardo salvato senza chiedere', async () => {
    const d = dipendenze({ leggi: jest.fn().mockResolvedValue({ osservazione: 'Salvata.', domanda: 'D?' }) });
    expect(await calcolaSguardo('2026-11-24', d)).toEqual({ osservazione: 'Salvata.', domanda: 'D?' });
    expect(d.chiedi).not.toHaveBeenCalled();
  });

  it('se non c\'è lo chiede una volta e lo salva', async () => {
    const d = dipendenze();
    expect(await calcolaSguardo('2026-11-24', d)).toEqual({ osservazione: 'O.', domanda: 'D?' });
    expect(d.prepara).toHaveBeenCalledWith('2026-11-24');
    expect(d.salva).toHaveBeenCalledWith('2026-11-24', { osservazione: 'O.', domanda: 'D?' });
  });

  it('due richieste insieme per la stessa apertura ne fanno partire una sola', async () => {
    const d = dipendenze();
    const [a, b] = await Promise.all([calcolaSguardo('2026-12-24', d), calcolaSguardo('2026-12-24', d)]);
    expect(a).toEqual(b);
    expect(d.chiedi).toHaveBeenCalledTimes(1);
  });

  it('salva lo sguardo e restituisce quello rimasto salvato', async () => {
    const d = dipendenze({ salva: jest.fn().mockResolvedValue({ osservazione: 'Primo.', domanda: 'D1?' }) });
    expect(await calcolaSguardo('2027-01-24', d)).toEqual({ osservazione: 'Primo.', domanda: 'D1?' });
  });

  it('se l\'AI non risponde non salva nulla e la scheda non compare', async () => {
    const d = dipendenze({ chiedi: jest.fn().mockResolvedValue(null) });
    expect(await calcolaSguardo('2026-11-24', d)).toBeNull();
    expect(d.salva).not.toHaveBeenCalled();
  });
});
