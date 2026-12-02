export type MovimentoPulsante = 'distendi' | 'raccogli' | 'increspa' | 'solleva';
export interface ProfiloPulsante {
  colore: string; accento: string; petali: number; profondita: number; fase: number;
  esponente: number; movimento: MovimentoPulsante; rimbalzo: boolean;
}
// Vocabolario grafico, senza corrispondenze cliniche o tradizionali.
const PROFILI: Record<string, ProfiloPulsante> = {
  felicita: { colore:'#f7c06a', accento:'#9ccfa3', petali:5, profondita:.07, fase:.8, esponente:.73, movimento:'solleva', rimbalzo:true },
  tristezza: { colore:'#8fb0dc', accento:'#fbf4e6', petali:3, profondita:.08, fase:2.4, esponente:.81, movimento:'distendi', rimbalzo:false },
  stanchezza: { colore:'#b8b0d0', accento:'#fbf4e6', petali:4, profondita:.04, fase:1.8, esponente:.88, movimento:'raccogli', rimbalzo:false },
  serenita: { colore:'#7fa595', accento:'#fbf4e6', petali:2, profondita:.06, fase:.5, esponente:.65, movimento:'distendi', rimbalzo:false },
  ansia: { colore:'#9a81bb', accento:'#fbf4e6', petali:7, profondita:.13, fase:.2, esponente:.55, movimento:'increspa', rimbalzo:true },
  attaccamento: { colore:'#79bdba', accento:'#fbf4e6', petali:3, profondita:.12, fase:1.2, esponente:.72, movimento:'raccogli', rimbalzo:false },
  gratitudine: { colore:'#e8b65a', accento:'#fbf4e6', petali:5, profondita:.15, fase:.5, esponente:.58, movimento:'solleva', rimbalzo:true },
  orgoglio: { colore:'#d9785f', accento:'#e8b65a', petali:4, profondita:.09, fase:1.6, esponente:.48, movimento:'solleva', rimbalzo:true },
  paura: { colore:'#9a81bb', accento:'#fbf4e6', petali:3, profondita:.15, fase:2.2, esponente:.62, movimento:'raccogli', rimbalzo:true },
  rabbia: { colore:'#d9785f', accento:'#e8b65a', petali:5, profondita:.12, fase:2.8, esponente:.44, movimento:'increspa', rimbalzo:true },
  nervosismo: { colore:'#d9785f', accento:'#fbf4e6', petali:8, profondita:.12, fase:1, esponente:.52, movimento:'increspa', rimbalzo:true },
  impazienza: { colore:'#e8b65a', accento:'#fbf4e6', petali:4, profondita:.15, fase:.2, esponente:.6, movimento:'solleva', rimbalzo:true },
  gelosia: { colore:'#7fa595', accento:'#79bdba', petali:6, profondita:.12, fase:1.5, esponente:.5, movimento:'raccogli', rimbalzo:false },
  dubbio: { colore:'#79bdba', accento:'#fbf4e6', petali:2, profondita:.18, fase:1.7, esponente:.56, movimento:'distendi', rimbalzo:false },
  confusione: { colore:'#9a81bb', accento:'#fbf4e6', petali:6, profondita:.15, fase:2.8, esponente:.62, movimento:'increspa', rimbalzo:true }
};
const NEUTRO: ProfiloPulsante = { colore:'#fbf4e6', accento:'#7fa595', petali:2, profondita:.02, fase:0, esponente:.5, movimento:'distendi', rimbalzo:false };
export function profiloPulsante(id: string): ProfiloPulsante {
  const nome = id.replace(/^stato-/, '');
  return PROFILI[nome === 'calma' ? 'serenita' : nome === 'agitazione' ? 'ansia' : nome] ?? NEUTRO;
}
