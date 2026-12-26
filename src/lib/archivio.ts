import kb from '../kb/kb.json';
import type { DatiPreset, Famiglia } from './preset';
import { linkWeb } from './pratichePersonali';

export interface Scheda { id: string; nome: string; tipo_voce: string; stato: string; [campo: string]: unknown }
export const famiglie = [
  ['autoguarigione', 'Autoguarigione NgalSo'], ['tara', 'Tara'], ['sarasvati', 'Sarasvatī'], ['shiva', 'Shiva'], ['lalita', 'Lalitā'], ['altro', 'Altro'], ['respiro', 'Respiro'], ['yoga', 'Yoga'], ['corpo', 'Corpo e medicina cinese'], ['ayurveda', 'Ayurveda Studies'], ['timer', 'Timer']
] as const;

function famiglia(v: Scheda): string {
  if (typeof v.famiglia === 'string') return v.famiglia;
  if (v.id.startsWith('tara-')) return 'tara';
  if (v.tipo === 'autoguarigione') return 'autoguarigione';
  if (v.tipo === 'pranayama' || ['kapalabhati'].includes(v.id)) return 'respiro';
  if (v.tradizione === 'yoga') return 'yoga';
  if (v.tradizione === 'ayurveda') return 'ayurveda';
  if (['baduanjin', 'drenaggio-linfatico-semplice'].includes(v.id)) return 'corpo';
  return 'altro';
}
// La durata proposta è la minima della scheda: prima dell'avvio si può sempre cambiare.
export function presetDaScheda(v: Scheda): DatiPreset {
  const f = famiglia(v);
  const p: DatiPreset = { nome: v.nome, praticaId: v.id, campana: true };
  if (famiglie.some(([id]) => id === f)) p.famiglia = f as Famiglia;
  if (typeof v.durataMin === 'number' && v.durataMin > 0) p.durataSec = Math.round(v.durataMin * 60);
  if (typeof v.link === 'string' && linkWeb(v.link)) p.link = v.link;
  return p;
}

// Un campo di sicurezza non definito (es. CONTENUTO_DA_FORNIRE) esclude la voce: nel dubbio, non compare.
const assente = (x: unknown) => x === undefined || x === false;
const TIPI_SCHEDA = ['pratica', 'divinita', 'rimedio', 'preset', 'riferimento'];
const visibile = (v: Scheda) => v.stato === 'verificato' && assente(v.richiedeIniziazione) && assente(v.irata);

// Consultazione personale delle schede disponibili: non modifica stati né candidate AI.
const consultabile = (v: Scheda) => TIPI_SCHEDA.includes(v.tipo_voce) && visibile(v);

export function schedeDellaFamiglia(id: string, voci = kb.voci as unknown as Scheda[]): Scheda[] {
  return voci.filter(v => consultabile(v) && famiglia(v) === id);
}

// La scheda di una voce e la sua famiglia, per aprirla da un link del consiglio: le voci nascoste non si aprono.
export function schedaPerId(id: string, voci = kb.voci as unknown as Scheda[]): { scheda: Scheda; famiglia: string } | null {
  const scheda = voci.find(v => v.id === id && consultabile(v));
  return scheda ? { scheda, famiglia: famiglia(scheda) } : null;
}

const normalizza = (testo: string) => testo.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('it');
const valoriTestuali = (valore: unknown): string => {
  if (typeof valore === 'string') return valore;
  if (Array.isArray(valore)) return valore.map(valoriTestuali).join(' ');
  if (valore && typeof valore === 'object') return Object.values(valore).map(valoriTestuali).join(' ');
  return '';
};

// Stessa visibilità dell'Archivio; ricerca locale anche nelle istruzioni, senza AI o rete.
export function cercaSchede(query: string, proprie: Scheda[] = []): { scheda: Scheda; famiglia: string }[] {
  const parole = normalizza(query).match(/[\p{L}\p{N}]+/gu) ?? [];
  if (!parole.length) return [];
  const testo = (v: Scheda) => normalizza(valoriTestuali([
    v.nome, famiglie.find(f => f[0] === famiglia(v))?.[1], v.tipo, v.tradizione,
    v.istruzioni, v.testo, v.note, v.passi
  ]));
  return [...kb.voci as unknown as Scheda[], ...proprie]
    .filter(v => {
      if (!consultabile(v)) return false;
      const contenuto = testo(v);
      return parole.every(p => contenuto.includes(p));
    })
    .sort((a, b) => {
      const nelNome = (v: Scheda) => parole.every(p => normalizza(v.nome).includes(p)) ? 0 : 1;
      return nelNome(a) - nelNome(b) || a.nome.localeCompare(b.nome, 'it');
    })
    .map(scheda => ({ scheda, famiglia: famiglia(scheda) }));
}

export { famiglia as famigliaDi };
