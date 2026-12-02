import { MOVIMENTO } from './costanti';

export interface Particella {
  x: number;
  y: number;
  dimensione: number;
  opacita: number;
  durata: number;
  ritardo: number;
}

// Generatore deterministico: le stesse particelle a ogni render, niente salti tra un avvio e l'altro.
function casuale(seme: number) {
  let s = seme >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function generaParticelle(seme: number): Particella[] {
  const p = MOVIMENTO.particelle;
  const caso = casuale(seme);
  const tra = (a: number, b: number) => a + (b - a) * caso();
  return Array.from({ length: p.numero }, () => {
    const angolo = tra(0, Math.PI * 2);
    const raggio = Math.sqrt(tra(p.raggioInterno ** 2, p.raggioEsterno ** 2));
    const durata = tra(p.durataMinima, p.durataMassima);
    return {
      x: Math.cos(angolo) * raggio,
      y: Math.sin(angolo) * raggio,
      dimensione: tra(p.dimensioneMinima, p.dimensioneMassima),
      opacita: tra(0.15, 1) * p.opacitaMassima,
      durata,
      ritardo: tra(0, durata)
    };
  });
}
