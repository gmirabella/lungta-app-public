import { MOVIMENTO } from '../ui/movimento/costanti';
import { scalaOverscroll, spostamentoParallasse } from '../ui/movimento/parallasse';
import { generaParticelle } from '../ui/movimento/campoParticelle';

describe('spostamentoParallasse', () => {
  it('un livello con fattore 0 scorre con il contenuto', () => {
    expect(spostamentoParallasse(200, 0)).toBe(0);
  });

  it('un livello con fattore 0,5 scorre a metà velocità', () => {
    expect(spostamentoParallasse(200, 0.5)).toBe(100);
  });

  it('nel rimbalzo oltre l\'inizio il livello resta ancorato in alto', () => {
    expect(spostamentoParallasse(-80, 0.5)).toBe(-80);
  });
});

describe('scalaOverscroll', () => {
  it('senza rimbalzo la scala è 1', () => {
    expect(scalaOverscroll(0)).toBe(1);
    expect(scalaOverscroll(300)).toBe(1);
  });

  it('tirando verso il basso la luna cresce, fino al massimo', () => {
    expect(scalaOverscroll(-60)).toBeGreaterThan(1);
    expect(scalaOverscroll(-5000)).toBe(MOVIMENTO.luna.scalaMassima);
  });
});

describe('generaParticelle', () => {
  const { numero, raggioInterno, raggioEsterno, opacitaMassima } = MOVIMENTO.particelle;

  it('genera il numero di particelle configurato', () => {
    expect(generaParticelle(7)).toHaveLength(numero);
  });

  it('a parità di seme genera le stesse particelle', () => {
    expect(generaParticelle(7)).toEqual(generaParticelle(7));
    expect(generaParticelle(7)).not.toEqual(generaParticelle(8));
  });

  it('dispone le particelle in un anello attorno alla luna, con opacità bassa', () => {
    for (const p of generaParticelle(3)) {
      const distanza = Math.hypot(p.x, p.y);
      expect(distanza).toBeGreaterThanOrEqual(raggioInterno - 0.001);
      expect(distanza).toBeLessThanOrEqual(raggioEsterno + 0.001);
      expect(p.opacita).toBeGreaterThan(0);
      expect(p.opacita).toBeLessThanOrEqual(opacitaMassima);
      expect(p.durata).toBeGreaterThan(0);
    }
  });
});
