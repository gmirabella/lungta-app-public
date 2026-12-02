import { schedaPerId } from './archivio';
import type { DatiPreset, Preset } from './preset';

export const PRATICHE_MATTINO = [
  { id: 'mattino-yoga', nome: 'Yoga', famiglia: 'yoga' },
  { id: 'mattino-baduanjin', nome: 'Qigong', famiglia: 'corpo' },
  { id: 'mattino-kum-nye', nome: 'Kum Nye', famiglia: 'corpo' }
] as const;

export const PRESET_MATTINO: DatiPreset[] = PRATICHE_MATTINO.flatMap(p => [10, 15].map(min => ({
  nome: `${p.nome} · ${min} min`, famiglia: p.famiglia, praticaId: p.id,
  durataSec: min * 60, campana: true, modalita: 'timer' as const
})));

export interface PassoMattino { nome: string; nota: string; durataSec: number }

// Solo le tre sequenze controllate: un timer generico non diventa una guida a una pratica rituale.
export function sequenzaMattino(p?: Pick<Preset, 'praticaId' | 'durataSec'>): PassoMattino[] {
  if (!p || !PRATICHE_MATTINO.some(v => v.id === p.praticaId) || ![600, 900].includes(p.durataSec ?? 0)) return [];
  const scheda = schedaPerId(p.praticaId!)?.scheda;
  if (!scheda || !Array.isArray(scheda.passi)) return [];
  const passi = scheda.passi as PassoMattino[];
  return passi.map((passo, i) => {
    let extra = 0;
    if (p.durataSec === 900) {
      if (p.praticaId === 'mattino-yoga' && i === passi.length - 1) extra = 300;
      if (p.praticaId === 'mattino-baduanjin') extra = i > 0 && i < 9 ? 30 : i === 9 ? 60 : 0;
      if (p.praticaId === 'mattino-kum-nye' && i > 0 && i % 2 === 0) extra = 100;
    }
    return { ...passo, durataSec: passo.durataSec + extra };
  });
}

export const tempoPasso = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function passoCorrente(passi: PassoMattino[], trascorsi: number) {
  let inizio = 0;
  for (let indice = 0; indice < passi.length; indice++) {
    const passo = passi[indice];
    const fine = inizio + passo.durataSec;
    if (trascorsi < fine) return { ...passo, indice, restante: fine - Math.max(inizio, trascorsi) };
    inizio = fine;
  }
  return null;
}
