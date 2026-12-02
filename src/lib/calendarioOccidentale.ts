import { attraversamentiSolari } from './longitudineSolare';

// Zodiaco tropicale: dodici segni di 30° contati dall'equinozio di marzo (0° Ariete).
// Elemento e modalità: Wikipedia, «Astrological sign», tabella dei segni.
export interface SegnoTropicale { nome: string; elemento: 'fuoco' | 'terra' | 'aria' | 'acqua'; modalita: 'cardinale' | 'fisso' | 'mobile' }

export const SEGNI_TROPICALI: readonly SegnoTropicale[] = [
  { nome: 'Ariete', elemento: 'fuoco', modalita: 'cardinale' },
  { nome: 'Toro', elemento: 'terra', modalita: 'fisso' },
  { nome: 'Gemelli', elemento: 'aria', modalita: 'mobile' },
  { nome: 'Cancro', elemento: 'acqua', modalita: 'cardinale' },
  { nome: 'Leone', elemento: 'fuoco', modalita: 'fisso' },
  { nome: 'Vergine', elemento: 'terra', modalita: 'mobile' },
  { nome: 'Bilancia', elemento: 'aria', modalita: 'cardinale' },
  { nome: 'Scorpione', elemento: 'acqua', modalita: 'fisso' },
  { nome: 'Sagittario', elemento: 'fuoco', modalita: 'mobile' },
  { nome: 'Capricorno', elemento: 'terra', modalita: 'cardinale' },
  { nome: 'Acquario', elemento: 'aria', modalita: 'fisso' },
  { nome: 'Pesci', elemento: 'acqua', modalita: 'mobile' }
];

export const FONTE_ZODIACO_TROPICALE = { testo: 'Wikipedia, «Sidereal and tropical astrology» e «Astrological sign»: zodiaco tropicale, elementi e modalità', url: 'https://en.wikipedia.org/wiki/Astrological_sign' };

export interface IngressoSegno { segno: SegnoTropicale; longitudine: number; istante: Date }

export function ingressiTropicali(da: Date, a: Date): IngressoSegno[] {
  return attraversamentiSolari(30, da, a).map(({ longitudine, istante }) => ({ segno: SEGNI_TROPICALI[longitudine / 30], longitudine, istante }));
}
