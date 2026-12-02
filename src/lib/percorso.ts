import { ALLENAMENTI, TipoAllenamento } from './allenamenti';
import { chiaveGiorno } from './data';
import type { Etichetta } from './consiglio';

const NOMI_TIPO: Record<string, string> = {
  meditazione: 'Meditazione',
  mantra: 'Mantra',
  autoguarigione: 'Autoguarigione',
  yoga_asana: 'Yoga',
  kriya: 'Kriya',
  pranayama: 'Pranayama',
  yoga_nidra: 'Yoga nidra',
  esercizio_corpo: 'Corpo',
  drenaggio: 'Drenaggio',
  rituale: 'Rituale'
};

export const nomeTipo = (tipo: string) => NOMI_TIPO[tipo] ?? tipo.replace(/_/g, ' ');

export interface SessionePercorso {
  tipo: string;
  inizio: string;
  durataEffettivaSec: number;
  nome?: string;
  emozioniPrima?: Etichetta[] | null;
  emozioniDopo?: Etichetta[] | null;
}

export interface AllenamentoPercorso {
  data: string;
  tipo: TipoAllenamento;
}

// da incluso, a escluso; entrambi a mezzanotte locale.
export interface Periodo {
  da: Date;
  a: Date;
}

export interface Riepilogo {
  minutiPerTipo: Record<string, number>;
  allenamenti: Record<TipoAllenamento, number>;
}

export function settimana(giorno: Date): Periodo {
  const giorniDaLunedi = (giorno.getDay() + 6) % 7;
  const da = new Date(giorno.getFullYear(), giorno.getMonth(), giorno.getDate() - giorniDaLunedi);
  const a = new Date(da.getFullYear(), da.getMonth(), da.getDate() + 7);
  return { da, a };
}

export interface GiornoTracker {
  data: string;
  iniziale: string;
  oggi: boolean;
  pratica: boolean;
  minuti: number;
  muayThai: boolean;
  sparring: boolean;
  yogaStudio: boolean;
}

export interface Tracker {
  giorni: GiornoTracker[];
  minuti: number;
  minutiPerTipo: Record<string, number>;
  vuota: boolean;
}

const INIZIALI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

// I sette giorni della settimana di `giorno`, lunedì-domenica in ora locale.
export function settimanaTracker(
  giorno: Date,
  sessioni: SessionePercorso[],
  allenamenti: AllenamentoPercorso[],
  oggi: Date = giorno
): Tracker {
  const { da } = settimana(giorno);
  const chiaveOggi = chiaveGiorno(oggi);
  const secondi = new Map<string, number>();
  for (const s of sessioni) {
    const chiave = chiaveGiorno(new Date(s.inizio));
    secondi.set(chiave, (secondi.get(chiave) ?? 0) + s.durataEffettivaSec);
  }
  const giorni = INIZIALI.map((iniziale, i): GiornoTracker => {
    const data = chiaveGiorno(new Date(da.getFullYear(), da.getMonth(), da.getDate() + i));
    const sec = secondi.get(data);
    const tipi = allenamenti.filter(a => a.data === data).map(a => a.tipo);
    return {
      data,
      iniziale,
      oggi: data === chiaveOggi,
      pratica: sec !== undefined,
      minuti: Math.round((sec ?? 0) / 60),
      muayThai: tipi.includes('muay_thai'),
      sparring: tipi.includes('sparring'),
      yogaStudio: tipi.includes('yoga_studio')
    };
  });
  const totale = giorni.reduce((somma, g) => somma + (secondi.get(g.data) ?? 0), 0);
  const { minutiPerTipo } = riepilogo(sessioni, [], settimana(giorno));
  return {
    giorni,
    minuti: Math.round(totale / 60),
    minutiPerTipo,
    vuota: giorni.every(g => !g.pratica && !g.muayThai && !g.sparring && !g.yogaStudio)
  };
}

export function mese(giorno: Date): Periodo {
  return {
    da: new Date(giorno.getFullYear(), giorno.getMonth(), 1),
    a: new Date(giorno.getFullYear(), giorno.getMonth() + 1, 1)
  };
}

export function riepilogo(sessioni: SessionePercorso[], allenamenti: AllenamentoPercorso[], periodo: Periodo): Riepilogo {
  const secondiPerTipo: Record<string, number> = {};
  for (const s of sessioni) {
    const inizio = new Date(s.inizio);
    if (inizio < periodo.da || inizio >= periodo.a) continue;
    secondiPerTipo[s.tipo] = (secondiPerTipo[s.tipo] ?? 0) + s.durataEffettivaSec;
  }
  const minutiPerTipo: Record<string, number> = {};
  for (const [tipo, sec] of Object.entries(secondiPerTipo)) minutiPerTipo[tipo] = Math.round(sec / 60);

  const primo = chiaveGiorno(periodo.da);
  const dopoUltimo = chiaveGiorno(periodo.a);
  const conteggio: Record<TipoAllenamento, number> = { muay_thai: 0, sparring: 0, yoga_studio: 0 };
  for (const al of allenamenti) {
    if (al.data >= primo && al.data < dopoUltimo) conteggio[al.tipo] += 1;
  }
  return { minutiPerTipo, allenamenti: conteggio };
}

// Cosa si è praticato in un giorno: sessioni in ordine di inizio, poi gli allenamenti.
export function storicoGiorno(data: string, sessioni: SessionePercorso[], allenamenti: AllenamentoPercorso[]): string[] {
  const delGiorno = sessioni
    .filter(s => chiaveGiorno(new Date(s.inizio)) === data)
    .sort((x, y) => x.inizio.localeCompare(y.inizio))
    .flatMap(s => [
      `${s.nome ?? nomeTipo(s.tipo)} · ${Math.round(s.durataEffettivaSec / 60)} min`,
      ...(s.emozioniPrima ? [
        `Prima: ${s.emozioniPrima.map(e => e.nome).join(', ') || 'Stato neutro'}`,
        `Dopo: ${s.emozioniDopo ? s.emozioniDopo.map(e => e.nome).join(', ') || 'Stato neutro' : 'Non registrato'}`
      ] : [])
    ]);
  const tipi = new Set(allenamenti.filter(a => a.data === data).map(a => a.tipo));
  return [...delGiorno, ...ALLENAMENTI.filter(a => tipi.has(a.tipo)).map(a => a.nome)];
}
