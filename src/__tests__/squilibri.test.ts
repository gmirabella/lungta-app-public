import { domandeApprovate, finestraSquilibri, finestraSquilibriDi } from '../lib/squilibri';
import type { VoceKb } from '../lib/consiglio';

// Calendario lunare finto: giorno di ottobre 2026 → giorno lunare tibetano.
function calendario(giorni: Record<number, number>) {
  return (d: Date) => giorni[d.getDate()];
}
const ottobre = (g: number) => new Date(2026, 9, g, 10);

describe('finestraSquilibri', () => {
  const normale = calendario({ 1: 5, 2: 6, 3: 7, 4: 8, 5: 9, 6: 10, 7: 11, 8: 12 });

  it('apre il giorno 8 e resta aperta tre giorni, poi si chiude', () => {
    expect(finestraSquilibri(ottobre(3), normale)).toBeNull();
    expect(finestraSquilibri(ottobre(4), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSquilibri(ottobre(5), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSquilibri(ottobre(6), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSquilibri(ottobre(7), normale)).toBeNull();
  });

  it('con il giorno 8 doppio apre al primo e conta i tre giorni da lì', () => {
    const doppio = calendario({ 1: 6, 2: 7, 3: 8, 4: 8, 5: 9, 6: 10 });
    expect(finestraSquilibri(ottobre(3), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSquilibri(ottobre(4), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSquilibri(ottobre(5), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSquilibri(ottobre(6), doppio)).toBeNull();
  });

  it('con il giorno 8 saltato apre il giorno successivo', () => {
    const saltato = calendario({ 1: 5, 2: 6, 3: 7, 4: 9, 5: 10, 6: 11, 7: 12 });
    expect(finestraSquilibri(ottobre(3), saltato)).toBeNull();
    expect(finestraSquilibri(ottobre(4), saltato)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSquilibri(ottobre(6), saltato)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSquilibri(ottobre(7), saltato)).toBeNull();
  });

  it('il passaggio al nuovo mese e un giorno saltato altrove non aprono nulla', () => {
    const altrove = calendario({ 1: 28, 2: 30, 3: 1, 4: 2, 5: 4, 6: 5 });
    for (const g of [2, 3, 4, 5, 6]) expect(finestraSquilibri(ottobre(g), altrove)).toBeNull();
  });

  it('con la luna vera apre l\'11 ottobre 2024, giorno lunare 8 al mattino, e si chiude il 14', () => {
    // Primo quarto del 10 ottobre 2024, 18:55 UTC: il giorno lunare 8 comincia poco dopo.
    const giorno = (g: number) => new Date(2024, 9, g, 12);
    expect(finestraSquilibriDi(giorno(10))).toBeNull();
    expect(finestraSquilibriDi(giorno(11))).toEqual({ apertura: '2024-10-11' });
    expect(finestraSquilibriDi(giorno(13))).toEqual({ apertura: '2024-10-11' });
    expect(finestraSquilibriDi(giorno(14))).toBeNull();
  });
});

describe('domandeApprovate', () => {
  // Domande di prova con testi fittizi: nessun contenuto della knowledge base viene inventato.
  const domanda = (id: string, over: Record<string, unknown> = {}) =>
    ({
      tipo_voce: 'domanda_squilibrio', id, stato: 'verificato', fonte: { testo: 'Fonte di prova' },
      testo: `Domanda ${id}`,
      risposte: [{ testo: 'Risposta A', squilibri: ['vata'] }, { testo: 'Risposta B', squilibri: [] }],
      ...over
    }) as unknown as VoceKb;

  it('prende solo le domande verificate, nell\'ordine della knowledge base, al massimo 5', () => {
    const voci = [
      domanda('d1'), domanda('d2', { stato: 'DA_VERIFICARE' }), domanda('d3'), domanda('d4'),
      domanda('d5', { testo: 'CONTENUTO_DA_FORNIRE' }), domanda('d6'), domanda('d7'), domanda('d8')
    ];
    expect(domandeApprovate(voci).map(d => d.id)).toEqual(['d1', 'd3', 'd4', 'd6', 'd7']);
  });

  it('toglie le risposte senza testo e le domande rimaste senza risposte', () => {
    const voci = [
      domanda('d1', { risposte: [{ testo: 'CONTENUTO_DA_FORNIRE', squilibri: ['pitta'] }, { testo: 'Risposta B', squilibri: [] }] }),
      domanda('d2', { risposte: [{ testo: 'CONTENUTO_DA_FORNIRE', squilibri: ['pitta'] }] }),
      domanda('d3', { risposte: 'CONTENUTO_DA_FORNIRE' }),
      domanda('d4', { risposte: [{ testo: 'Risposta C', squilibri: 'CONTENUTO_DA_FORNIRE' }] })
    ];
    expect(domandeApprovate(voci)).toEqual([{ id: 'd1', testo: 'Domanda d1', risposte: [{ testo: 'Risposta B', squilibri: [] }] }]);
  });
});
