import { MovimentoPulsante, profiloPulsante } from './formePulsanti';
export { scenaSfera } from './sfera';

export interface ParametriGalassia {
  bracci: number; avvolgimento: number; raggio: number; dispersione: number; spessore: number; barra: number;
  inclinazioneX: number; inclinazioneZ: number; esponente: number; sogliaNucleo: number; scalaNucleo: number;
}
export interface ScenaGalassia { parametri: ParametriGalassia; palette: [string, string, string] }

// Galassia "universo" del file Spline, con il nucleo già alleggerito come nello script della scena.
const PARTENZA: ScenaGalassia = {
  parametri: { bracci: 2, avvolgimento: 8.2, raggio: 128, dispersione: 0.3, spessore: 9, barra: 1, inclinazioneX: 0.46, inclinazioneZ: -0.4, esponente: 0.85, sogliaNucleo: 0.14, scalaNucleo: 1.36 },
  palette: ['#f8f0e0', '#f0b0a0', '#8fa8e0']
};

// Le quattro galassie del file Spline (luna, saturno, onda, pianeta), scelte dal movimento del pulsante.
const FAMIGLIE: Record<MovimentoPulsante, { parametri: ParametriGalassia; interno: string }> = {
  distendi: { interno: '#f8f0e0', parametri: { bracci: 2, avvolgimento: 6, raggio: 132, dispersione: 0.35, spessore: 8, barra: 1, inclinazioneX: 0.8, inclinazioneZ: 0.22, esponente: 0.85, sogliaNucleo: 0.12, scalaNucleo: 1.24 } },
  solleva: { interno: '#f8f0e0', parametri: { bracci: 3, avvolgimento: 10.5, raggio: 120, dispersione: 0.25, spessore: 8, barra: 1, inclinazioneX: 0.55, inclinazioneZ: -0.45, esponente: 0.8, sogliaNucleo: 0.18, scalaNucleo: 1.44 } },
  increspa: { interno: '#f0b0a0', parametri: { bracci: 2, avvolgimento: 5, raggio: 138, dispersione: 0.7, spessore: 14, barra: 2.1, inclinazioneX: 0.7, inclinazioneZ: 0.3, esponente: 0.95, sogliaNucleo: 0.12, scalaNucleo: 1.2 } },
  raccogli: { interno: '#f0b0a0', parametri: { bracci: 4, avvolgimento: 3, raggio: 142, dispersione: 0.9, spessore: 30, barra: 1, inclinazioneX: 1.38, inclinazioneZ: 0.08, esponente: 0.7, sogliaNucleo: 0.26, scalaNucleo: 1.28 } }
};

const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const esadecimale = (c: number[]) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const schiarisci = (c: string) => esadecimale(rgb(c).map(v => v + (255 - v) * 0.25));

// Ogni pulsante varia la galassia della sua famiglia: vocabolario grafico, senza corrispondenze cliniche.
function galassiaDi(id: string): ScenaGalassia {
  const p = profiloPulsante(id);
  const { parametri: f, interno } = FAMIGLIE[p.movimento];
  return {
    parametri: {
      ...f,
      bracci: f.bracci + (p.petali >= 6 ? 1 : 0),
      avvolgimento: f.avvolgimento * (0.8 + p.esponente * 0.4),
      dispersione: f.dispersione + p.profondita * 0.5,
      inclinazioneZ: f.inclinazioneZ + (p.fase - 1.5) * 0.15
    },
    palette: [interno, p.colore, schiarisci(p.colore)]
  };
}

export function scenaGalassia(ids: string[]): ScenaGalassia {
  if (!ids.length) return PARTENZA;
  // Ordine canonico: la stessa scelta dà la stessa galassia, anche nei decimali.
  const scene = [...new Set(ids)].sort().map(galassiaDi);
  const media = (valori: number[]) => valori.reduce((a, v) => a + v, 0) / valori.length;
  const parametri = { ...PARTENZA.parametri };
  for (const k of Object.keys(parametri) as (keyof ParametriGalassia)[]) parametri[k] = media(scene.map(s => s.parametri[k]));
  parametri.bracci = Math.max(2, Math.round(parametri.bracci));
  const palette = [0, 1, 2].map(i => esadecimale([0, 1, 2].map(c => media(scene.map(s => rgb(s.palette[i])[c]))))) as ScenaGalassia['palette'];
  return { parametri, palette };
}
