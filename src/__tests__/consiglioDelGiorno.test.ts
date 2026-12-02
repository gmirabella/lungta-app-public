import { calcolaConsiglio, contaAllenamenti, Dipendenze } from '../lib/consiglioDelGiorno';
import type { RichiestaConsiglio } from '../lib/worker';

const richiesta = { candidati: [{ id: 'alfa', nome: 'Alfa' }] } as unknown as RichiestaConsiglio;

function dipendenze(over: Partial<Dipendenze> = {}): Dipendenze {
  return {
    leggi: jest.fn().mockResolvedValue(null),
    salva: jest.fn().mockResolvedValue(undefined),
    prepara: jest.fn().mockResolvedValue(richiesta),
    chiedi: jest.fn().mockResolvedValue({ testo: 'Testo.', praticaIds: ['alfa'], ripiego: false }),
    ...over
  };
}

it('il consiglio di base già salvato oggi si mostra senza chiedere al Worker', async () => {
  const d = dipendenze({ leggi: jest.fn().mockResolvedValue({ data: '2026-10-29', testo: 'Salvato.', praticaIds: ['alfa'] }) });
  expect(await calcolaConsiglio('2026-10-29', {}, d)).toEqual({ testo: 'Salvato.', praticaIds: ['alfa'], ripiego: false });
  expect(d.leggi).toHaveBeenCalledWith('2026-10-29', undefined);
  expect(d.chiedi).not.toHaveBeenCalled();
});

it('senza consiglio salvato lo chiede e salva la risposta valida', async () => {
  const d = dipendenze();
  expect(await calcolaConsiglio('2026-10-29', {}, d)).toEqual({ testo: 'Testo.', praticaIds: ['alfa'], ripiego: false });
  expect(d.chiedi).toHaveBeenCalledWith(richiesta);
  expect(d.salva).toHaveBeenCalledWith('2026-10-29', 'Testo.', ['alfa'], undefined);
});

it('il ripiego si mostra ma non si salva, così alla prossima apertura si riprova', async () => {
  const d = dipendenze({ chiedi: jest.fn().mockResolvedValue({ testo: 'Alfa', praticaIds: ['alfa'], ripiego: true }) });
  expect((await calcolaConsiglio('2026-10-29', {}, d))?.ripiego).toBe(true);
  expect(d.salva).not.toHaveBeenCalled();
});

it('con un\'etichetta legge e salva il consiglio di quelle etichette', async () => {
  const d = dipendenze();
  const scelta = { stato: { id: 'stato-a', nome: 'Stato A' } };
  await calcolaConsiglio('2026-10-29', scelta, d);
  expect(d.leggi).toHaveBeenCalledWith('2026-10-29', { statoId: 'stato-a' });
  expect(d.prepara).toHaveBeenCalledWith(scelta);
  expect(d.salva).toHaveBeenCalledWith('2026-10-29', 'Testo.', ['alfa'], { statoId: 'stato-a' });
});

it('con un\'etichetta e il limite giornaliero raggiunto resta visibile il consiglio di base salvato', async () => {
  const leggi = jest.fn(async (_: string, e?: object) => (e ? null : { data: '2026-10-29', testo: 'Base.', praticaIds: ['alfa'] }));
  const d = dipendenze({ leggi, chiedi: jest.fn().mockResolvedValue({ testo: 'Alfa', praticaIds: ['alfa'], ripiego: true, limite: true }) });
  expect(await calcolaConsiglio('2026-10-29', { zona: { id: 'zona-a', nome: 'Zona A' } }, d)).toEqual({ testo: 'Base.', praticaIds: ['alfa'], ripiego: false });
  expect(d.salva).not.toHaveBeenCalled();
});

it('con il limite raggiunto e nessun consiglio di base salvato mostra il ripiego', async () => {
  const d = dipendenze({ chiedi: jest.fn().mockResolvedValue({ testo: 'Alfa', praticaIds: ['alfa'], ripiego: true, limite: true }) });
  expect((await calcolaConsiglio('2026-10-29', { zona: { id: 'zona-a', nome: 'Zona A' } }, d))?.testo).toBe('Alfa');
});

it('due richieste insieme per lo stesso giorno ed etichette ne fanno partire una sola', async () => {
  const d = dipendenze();
  const [a, b] = await Promise.all([calcolaConsiglio('2027-02-01', {}, d), calcolaConsiglio('2027-02-01', {}, d)]);
  expect(a).toEqual(b);
  expect(d.chiedi).toHaveBeenCalledTimes(1);
});

it('senza candidate non chiede nulla al Worker', async () => {
  const d = dipendenze({ prepara: jest.fn().mockResolvedValue(null) });
  expect(await calcolaConsiglio('2026-10-29', {}, d)).toBeNull();
  expect(d.chiedi).not.toHaveBeenCalled();
});

it('gli allenamenti passati all\'AI contano anche lo yoga in studio, accanto a Muay Thai e Sparring', () => {
  expect(contaAllenamenti([
    { data: '2026-11-01', tipo: 'muay_thai' },
    { data: '2026-11-02', tipo: 'yoga_studio' },
    { data: '2026-11-03', tipo: 'yoga_studio' }
  ])).toEqual({ muay_thai: 1, sparring: 0, yoga_studio: 2 });
});
