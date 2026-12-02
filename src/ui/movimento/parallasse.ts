import { MOVIMENTO } from './costanti';

// Traslazione verticale di un livello: con fattore f il livello scorre a velocità (1 - f) rispetto al contenuto.
export function spostamentoParallasse(scrollY: number, fattore: number): number {
  'worklet';
  if (scrollY < 0) return scrollY;
  return scrollY * fattore;
}

export function scalaOverscroll(scrollY: number): number {
  'worklet';
  if (scrollY >= 0) return 1;
  const { scalaMassima, rimbalzoPerScalaMassima } = MOVIMENTO.luna;
  const t = Math.min(1, -scrollY / rimbalzoPerScalaMassima);
  return 1 + (scalaMassima - 1) * t;
}
