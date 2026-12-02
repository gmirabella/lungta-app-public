import { finestraSemina, finestraSeminaDi } from '../lib/semina';

// Calendario lunare finto: giorno di ottobre 2026 → giorno lunare tibetano.
function calendario(giorni: Record<number, number>) {
  return (d: Date) => giorni[d.getDate()];
}
const ottobre = (g: number) => new Date(2026, 9, g, 10);

describe('finestraSemina', () => {
  const normale = calendario({ 1: 27, 2: 28, 3: 29, 4: 30, 5: 1, 6: 2, 7: 3, 8: 4 });

  it('apre il giorno 30 e resta aperta tre giorni, poi si chiude', () => {
    expect(finestraSemina(ottobre(3), normale)).toBeNull();
    expect(finestraSemina(ottobre(4), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSemina(ottobre(5), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSemina(ottobre(6), normale)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSemina(ottobre(7), normale)).toBeNull();
  });

  it('con il giorno 30 doppio apre al primo e conta i tre giorni da lì', () => {
    const doppio = calendario({ 1: 28, 2: 29, 3: 30, 4: 30, 5: 1, 6: 2 });
    expect(finestraSemina(ottobre(3), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSemina(ottobre(4), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSemina(ottobre(5), doppio)).toEqual({ apertura: '2026-10-03' });
    expect(finestraSemina(ottobre(6), doppio)).toBeNull();
  });

  it('con il giorno 30 saltato apre il giorno in cui comincia il nuovo mese lunare', () => {
    const saltato = calendario({ 1: 27, 2: 28, 3: 29, 4: 1, 5: 2, 6: 3, 7: 4 });
    expect(finestraSemina(ottobre(3), saltato)).toBeNull();
    expect(finestraSemina(ottobre(4), saltato)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSemina(ottobre(6), saltato)).toEqual({ apertura: '2026-10-04' });
    expect(finestraSemina(ottobre(7), saltato)).toBeNull();
  });

  it('con la luna vera apre il 2 ottobre 2024, giorno della luna nuova, e si chiude il 5', () => {
    // Luna nuova del 2 ottobre 2024, 18:49 UTC: al mattino del 2 è il giorno lunare 30.
    const giorno = (g: number) => new Date(2024, 9, g, 12);
    expect(finestraSeminaDi(giorno(1))).toBeNull();
    expect(finestraSeminaDi(giorno(2))).toEqual({ apertura: '2024-10-02' });
    expect(finestraSeminaDi(giorno(4))).toEqual({ apertura: '2024-10-02' });
    expect(finestraSeminaDi(giorno(5))).toBeNull();
  });

  it('un giorno lunare saltato a metà mese non apre nulla', () => {
    const metaMese = calendario({ 1: 12, 2: 13, 3: 15, 4: 16, 5: 17 });
    for (const g of [3, 4, 5]) expect(finestraSemina(ottobre(g), metaMese)).toBeNull();
  });
});
