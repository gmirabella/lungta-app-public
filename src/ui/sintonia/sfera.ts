import geometrie from './sfera.generated.json';

export interface ProfiloSfera {
  id: string; nome: string; codice: number; altezza: number; minimo: number; massimo: number;
  spessore: [number, number]; densita: number; rotazione: number; vuoto: number; raggio: number; scala: number; colore: string;
}
export const PROFILI_SFERA: ProfiloSfera[] = [
  { id:'stato-serenita', nome:'Serenità', codice:0, altezza:44, minimo:36, massimo:52, spessore:[.7,1], densita:1, rotazione:.06, vuoto:0, raggio:1, scala:1.6, colore:'#a9ddd0' },
  { id:'stato-gratitudine', nome:'Gratitudine', codice:1, altezza:12, minimo:11, massimo:16, spessore:[.7,1.3], densita:1, rotazione:.05, vuoto:0, raggio:1, scala:1, colore:'#f2c98f' },
  { id:'stato-attaccamento', nome:'Attaccamento', codice:2, altezza:26, minimo:19, massimo:28, spessore:[.9,1.2], densita:1, rotazione:.08, vuoto:0, raggio:1, scala:2.3, colore:'#f2a9bb' },
  { id:'stato-confusione', nome:'Confusione', codice:3, altezza:34, minimo:24, massimo:38, spessore:[.8,1.1], densita:.8, rotazione:.12, vuoto:.55, raggio:1, scala:2, colore:'#b9a2e0' },
  { id:'stato-gelosia', nome:'Gelosia', codice:5, altezza:32, minimo:26, massimo:40, spessore:[.8,1.1], densita:1, rotazione:.2, vuoto:0, raggio:1, scala:2, colore:'#8fcfa0' },
  { id:'stato-paura', nome:'Paura', codice:7, altezza:36, minimo:26, massimo:44, spessore:[.8,1.1], densita:.75, rotazione:.12, vuoto:.95, raggio:.8, scala:1.95, colore:'#a9c4ee' },
  { id:'stato-rabbia', nome:'Rabbia', codice:8, altezza:40, minimo:28, massimo:52, spessore:[.9,1.3], densita:1, rotazione:.3, vuoto:0, raggio:1.05, scala:1.7, colore:'#ee9484' },
  { id:'stato-ansia', nome:'Ansia', codice:9, altezza:46, minimo:34, massimo:54, spessore:[.9,1.2], densita:1, rotazione:.25, vuoto:.2, raggio:1, scala:1.55, colore:'#c3b9ee' },
  { id:'stato-nervosismo', nome:'Nervosismo', codice:10, altezza:24, minimo:12, massimo:24, spessore:[.7,1], densita:1, rotazione:.3, vuoto:0, raggio:1, scala:2.4, colore:'#b4b6ba' },
  { id:'stato-impazienza', nome:'Impazienza', codice:11, altezza:19, minimo:12, massimo:20, spessore:[.7,.9], densita:.6, rotazione:.2, vuoto:0, raggio:1, scala:2.1, colore:'#f4c88a' },
  { id:'stato-felicita', nome:'Felicità', codice:12, altezza:4, minimo:3.4, massimo:4.6, spessore:[1.7,2.4], densita:.5, rotazione:.08, vuoto:0, raggio:1.15, scala:1, colore:'#f7c06a' },
  { id:'stato-tristezza', nome:'Tristezza', codice:4, altezza:1.6, minimo:1.6, massimo:1.6, spessore:[.7,1.05], densita:.62, rotazione:.05, vuoto:1, raggio:1, scala:1, colore:'#8fb0dc' },
  { id:'stato-stanchezza', nome:'Stanchezza', codice:14, altezza:1, minimo:1, massimo:1.3, spessore:[.8,1.1], densita:.5, rotazione:.02, vuoto:.5, raggio:1, scala:3.7, colore:'#b8b0d0' }
];
export interface ScenaSfera { emozioni: (ProfiloSfera & { peso: number })[] }
export function scenaSfera(ids: readonly string[]): ScenaSfera {
  const profili = [...new Set(ids)].sort().flatMap(id => PROFILI_SFERA.filter(p => p.id === id));
  return { emozioni: profili.map(p => ({ ...p, peso: 1 / profili.length })) };
}

export function geometriaSfera(id: string) {
  const profilo = PROFILI_SFERA.find(p => p.id === id);
  const geometria = geometrie.find(g => g.name === profilo?.nome);
  if (!geometria) throw new Error('Geometria della sfera non disponibile');
  return geometria;
}