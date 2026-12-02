import { mese, riepilogo, settimana, settimanaTracker, storicoGiorno } from '../lib/percorso';

const ore = (y: number, m: number, g: number, h: number, min = 0) => new Date(y, m - 1, g, h, min).toISOString();

describe('riepilogo della settimana', () => {
  it('somma minuti per tipo e allenamenti da lunedì a domenica sera, date locali', () => {
    // giovedì 29 ottobre 2026: settimana da lunedì 26 a domenica 1 novembre
    const periodo = settimana(new Date(2026, 9, 29, 12));
    const sessioni = [
      { tipo: 'meditazione', inizio: ore(2026, 10, 26, 0, 5), durataEffettivaSec: 600 },
      { tipo: 'meditazione', inizio: ore(2026, 11, 1, 23, 50), durataEffettivaSec: 900 },
      { tipo: 'pranayama', inizio: ore(2026, 10, 28, 7), durataEffettivaSec: 300 },
      { tipo: 'meditazione', inizio: ore(2026, 10, 25, 23, 59), durataEffettivaSec: 1200 },
      { tipo: 'meditazione', inizio: ore(2026, 11, 2, 0, 1), durataEffettivaSec: 1200 }
    ];
    const allenamenti = [
      { data: '2026-10-26', tipo: 'muay_thai' as const },
      { data: '2026-11-01', tipo: 'sparring' as const },
      { data: '2026-10-25', tipo: 'muay_thai' as const },
      { data: '2026-11-02', tipo: 'sparring' as const }
    ];

    expect(riepilogo(sessioni, allenamenti, periodo)).toEqual({
      minutiPerTipo: { meditazione: 25, pranayama: 5 },
      allenamenti: { muay_thai: 1, sparring: 1, yoga_studio: 0 }
    });
  });

  it('la settimana del cambio d\'ora (25 ottobre 2026) include la domenica sera', () => {
    const periodo = settimana(new Date(2026, 9, 21, 12));
    const sessioni = [{ tipo: 'meditazione', inizio: ore(2026, 10, 25, 23, 30), durataEffettivaSec: 600 }];
    expect(riepilogo(sessioni, [], periodo).minutiPerTipo).toEqual({ meditazione: 10 });
  });
});

describe('riepilogo del mese', () => {
  it('conta dal primo all\'ultimo giorno del mese, esclusi i giorni a cavallo', () => {
    const periodo = mese(new Date(2026, 9, 29, 12));
    const sessioni = [
      { tipo: 'pranayama', inizio: ore(2026, 10, 1, 0, 0), durataEffettivaSec: 300 },
      { tipo: 'pranayama', inizio: ore(2026, 10, 31, 23, 59), durataEffettivaSec: 600 },
      { tipo: 'pranayama', inizio: ore(2026, 9, 30, 23, 59), durataEffettivaSec: 600 },
      { tipo: 'pranayama', inizio: ore(2026, 11, 1, 0, 0), durataEffettivaSec: 600 }
    ];
    const allenamenti = [
      { data: '2026-10-01', tipo: 'sparring' as const },
      { data: '2026-10-31', tipo: 'sparring' as const },
      { data: '2026-11-01', tipo: 'sparring' as const }
    ];
    expect(riepilogo(sessioni, allenamenti, periodo)).toEqual({
      minutiPerTipo: { pranayama: 15 },
      allenamenti: { muay_thai: 0, sparring: 2, yoga_studio: 0 }
    });
  });

  it('dicembre si chiude al 31 e gennaio dell\'anno dopo resta fuori', () => {
    const periodo = mese(new Date(2026, 11, 15));
    expect(periodo.da).toEqual(new Date(2026, 11, 1));
    expect(periodo.a).toEqual(new Date(2027, 0, 1));
  });
});

describe('tracker della settimana', () => {
  // giovedì 29 ottobre 2026: settimana da lunedì 26 a domenica 1 novembre
  const giovedi = new Date(2026, 9, 29, 12);

  it('elenca i sette giorni da lunedì a domenica con le iniziali e riconosce oggi', () => {
    const t = settimanaTracker(giovedi, [], []);
    expect(t.giorni.map(g => g.iniziale)).toEqual(['L', 'M', 'M', 'G', 'V', 'S', 'D']);
    expect(t.giorni.map(g => g.data)).toEqual([
      '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'
    ]);
    expect(t.giorni.map(g => g.oggi)).toEqual([false, false, false, true, false, false, false]);
    expect(t.vuota).toBe(true);
    expect(t.minuti).toBe(0);
  });

  it('segna i giorni con almeno una sessione e somma i minuti, ai bordi della settimana in ora locale', () => {
    const sessioni = [
      { tipo: 'meditazione', inizio: ore(2026, 10, 26, 0, 5), durataEffettivaSec: 600 },
      { tipo: 'pranayama', inizio: ore(2026, 10, 26, 18), durataEffettivaSec: 330 },
      { tipo: 'meditazione', inizio: ore(2026, 11, 1, 23, 50), durataEffettivaSec: 900 },
      { tipo: 'meditazione', inizio: ore(2026, 10, 25, 23, 59), durataEffettivaSec: 1200 },
      { tipo: 'meditazione', inizio: ore(2026, 11, 2, 0, 1), durataEffettivaSec: 1200 }
    ];
    const t = settimanaTracker(giovedi, sessioni, []);
    expect(t.giorni.map(g => g.pratica)).toEqual([true, false, false, false, false, false, true]);
    expect(t.giorni[0].minuti).toBe(16);
    expect(t.minuti).toBe(31);
    expect(t.minutiPerTipo).toEqual({ meditazione: 25, pranayama: 6 });
    expect(t.vuota).toBe(false);
  });

  it('segna Muay Thai e Sparring per giorno, solo dentro la settimana', () => {
    const allenamenti = [
      { data: '2026-10-27', tipo: 'muay_thai' as const },
      { data: '2026-10-27', tipo: 'sparring' as const },
      { data: '2026-11-01', tipo: 'sparring' as const },
      { data: '2026-10-31', tipo: 'yoga_studio' as const },
      { data: '2026-10-25', tipo: 'muay_thai' as const },
      { data: '2026-11-02', tipo: 'sparring' as const }
    ];
    const t = settimanaTracker(giovedi, [], allenamenti);
    expect(t.giorni.map(g => g.yogaStudio)).toEqual([false, false, false, false, false, true, false]);
    expect(t.giorni.map(g => g.muayThai)).toEqual([false, true, false, false, false, false, false]);
    expect(t.giorni.map(g => g.sparring)).toEqual([false, true, false, false, false, false, true]);
    expect(t.giorni.every(g => !g.pratica)).toBe(true);
    expect(t.vuota).toBe(false);
  });

  it("la settimana del cambio d'ora termina domenica 25 ottobre a mezzanotte locale", () => {
    const sessioni = [{ tipo: 'meditazione', inizio: ore(2026, 10, 25, 23, 30), durataEffettivaSec: 600 }];
    const t = settimanaTracker(new Date(2026, 9, 21, 12), sessioni, []);
    expect(t.giorni[6].data).toBe('2026-10-25');
    expect(t.giorni[6].pratica).toBe(true);
    expect(t.minuti).toBe(10);
  });

  it('domenica appartiene alla settimana iniziata il lunedì prima', () => {
    const t = settimanaTracker(new Date(2026, 10, 1, 22), [], []);
    expect(t.giorni[0].data).toBe('2026-10-26');
    expect(t.giorni[6].oggi).toBe(true);
  });

  it('in una settimana passata nessun giorno è oggi', () => {
    const t = settimanaTracker(new Date(2026, 9, 21, 12), [], [], giovedi);
    expect(t.giorni.some(g => g.oggi)).toBe(false);
  });
});

describe('storico del giorno', () => {
  it('mostra le emozioni prima e dopo e distingue una registrazione finale assente', () => {
    const sessioni = [
      { tipo: 'meditazione', inizio: ore(2026, 11, 5, 10), durataEffettivaSec: 600, emozioniPrima: [{ id: 'stato-ansia', nome: 'Ansia' }], emozioniDopo: [{ id: 'stato-serenita', nome: 'Serenità' }] },
      { tipo: 'meditazione', inizio: ore(2026, 11, 5, 12), durataEffettivaSec: 300, emozioniPrima: [], emozioniDopo: null }
    ];
    expect(storicoGiorno('2026-11-05', sessioni, [])).toEqual([
      'Meditazione · 10 min', 'Prima: Ansia', 'Dopo: Serenità',
      'Meditazione · 5 min', 'Prima: Stato neutro', 'Dopo: Non registrato'
    ]);
  });

  it('elenca le pratiche del giorno in ordine, con nome e durata, poi gli allenamenti', () => {
    const sessioni = [
      { tipo: 'pranayama', inizio: ore(2026, 10, 31, 19), durataEffettivaSec: 610 },
      { tipo: 'autoguarigione', nome: 'Autoguarigione II · corto', inizio: ore(2026, 10, 31, 7), durataEffettivaSec: 1500 },
      { tipo: 'meditazione', inizio: ore(2026, 11, 1, 0, 5), durataEffettivaSec: 600 }
    ];
    const allenamenti = [
      { data: '2026-10-31', tipo: 'yoga_studio' as const },
      { data: '2026-10-31', tipo: 'muay_thai' as const },
      { data: '2026-11-01', tipo: 'sparring' as const }
    ];
    expect(storicoGiorno('2026-10-31', sessioni, allenamenti)).toEqual([
      'Autoguarigione II · corto · 25 min',
      'Pranayama · 10 min',
      'Muay Thai',
      'Yoga in studio'
    ]);
  });

  it('un giorno senza nulla resta vuoto', () => {
    expect(storicoGiorno('2026-10-30', [], [])).toEqual([]);
  });
});
