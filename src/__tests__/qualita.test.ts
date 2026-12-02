import { FaseCiclo } from '../lib/fase';
import { QUALITA_CICLO, qualitaDelMomento } from '../lib/qualita';

const FASI: FaseCiclo[] = ['mestruale', 'follicolare', 'ovulatoria', 'luteale'];

describe('qualitaDelMomento', () => {
  it.each(FASI)('per la fase %s non mostra cifre né il nome della fase', fase => {
    const testo = qualitaDelMomento(fase, { ...QUALITA_CICLO, [fase]: 'tempo di raccoglimento' });
    expect(testo).toBe('tempo di raccoglimento');
    expect(testo).not.toMatch(/\d/);
    expect(testo).not.toMatch(new RegExp(FASI.join('|'), 'i'));
  });

  it('una qualità ancora da fornire non viene mostrata', () => {
    expect(qualitaDelMomento('luteale', { ...QUALITA_CICLO, luteale: 'CONTENUTO_DA_FORNIRE' })).toBeNull();
  });

  it('senza fase stimata non mostra nulla', () => {
    expect(qualitaDelMomento(null)).toBeNull();
  });

  it('le qualità configurate sono segnaposti oppure testi senza cifre né nomi di fase', () => {
    for (const testo of Object.values(QUALITA_CICLO)) {
      if (testo === 'CONTENUTO_DA_FORNIRE') continue;
      expect(testo).not.toMatch(/\d/);
      expect(testo).not.toMatch(new RegExp(FASI.join('|'), 'i'));
    }
  });

  it('rifiuta una qualità che contiene una cifra o il nome di una fase', () => {
    expect(qualitaDelMomento('mestruale', { ...QUALITA_CICLO, mestruale: 'giorno 3' })).toBeNull();
    expect(qualitaDelMomento('mestruale', { ...QUALITA_CICLO, mestruale: 'fase follicolare' })).toBeNull();
  });
});
