export const SOGLIA_SALVATAGGIO_SEC = 120;

export interface StatoTimer {
  durataSec: number;
  inizio: number;
  pause: { da: number; a?: number }[];
  fine?: number;
}

export function avvia(durataSec: number, adesso: number): StatoTimer {
  return { durataSec, inizio: adesso, pause: [] };
}

export function pausa(t: StatoTimer, adesso: number): StatoTimer {
  return { ...t, pause: [...t.pause, { da: adesso }] };
}

export function riprendi(t: StatoTimer, adesso: number): StatoTimer {
  return { ...t, pause: t.pause.map(p => (p.a === undefined ? { ...p, a: adesso } : p)) };
}

export function ferma(t: StatoTimer, adesso: number): StatoTimer {
  return { ...riprendi(t, adesso), fine: adesso };
}

export function effettivoSec(t: StatoTimer, adesso: number): number {
  const fine = t.fine ?? adesso;
  const inPausa = t.pause.reduce((tot, p) => tot + ((p.a ?? fine) - p.da), 0);
  return Math.min(t.durataSec, Math.floor((fine - t.inizio - inPausa) / 1000));
}

export function scaduto(t: StatoTimer, adesso: number): boolean {
  return effettivoSec(t, adesso) >= t.durataSec;
}

export function daSalvare(t: StatoTimer): boolean {
  return t.fine !== undefined && effettivoSec(t, t.fine) >= SOGLIA_SALVATAGGIO_SEC;
}
