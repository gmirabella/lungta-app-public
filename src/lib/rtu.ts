import { Rasi, sankrantiTra } from './vedico';

// Le sei ṛtu sono elencate in Caraka Saṃhitā, Sūtrasthāna 6.4; Aṣṭāṅga Hṛdaya, Sūtrasthāna 3.1 le conta a coppie di mesi
// a partire da Māgha (mese lunare). Il passaggio ai mesi solari siderali segue la tabella editoriale "Vidhi vimarśa"
// di Caraka Saṃhitā Online (Sūtrasthāna 6), non il verso: è un'interpretazione, dichiarata come tale.
// https://www.carakasamhitaonline.com/index.php?title=Tasyashiteeya_Adhyaya
// Le stagioni descritte sono quelle del subcontinente indiano. Lo schema civile europeo scelto
// per il calendario dell'app è separato in rtuRosenberg.ts.

const RTU = [
  { id: 'sisira', nome: 'Śiśira', rasi: ['Makara', 'Kumbha'], longitudine: 270 },
  { id: 'vasanta', nome: 'Vasanta', rasi: ['Mīna', 'Meṣa'], longitudine: 330 },
  { id: 'grisma', nome: 'Grīṣma', rasi: ['Vṛṣabha', 'Mithuna'], longitudine: 30 },
  { id: 'varsa', nome: 'Varṣā', rasi: ['Karka', 'Siṃha'], longitudine: 90 },
  { id: 'sarad', nome: 'Śarad', rasi: ['Kanyā', 'Tulā'], longitudine: 150 },
  { id: 'hemanta', nome: 'Hemanta', rasi: ['Vṛścika', 'Dhanu'], longitudine: 210 }
] as const satisfies readonly { id: string; nome: string; rasi: readonly [Rasi, Rasi]; longitudine: number }[];

export type IdRtu = (typeof RTU)[number]['id'];
export interface Rtu { id: IdRtu; nome: string; rasi: readonly [Rasi, Rasi]; convenzione: 'tradizionale'; inizio: Date; fine: Date }

const GIORNO_MS = 86400000;

// Ṛtu tradizionali che si sovrappongono a [da, a), ordinate per inizio.
export function rtuTra(da: Date, a: Date): Rtu[] {
  const ingressi = sankrantiTra(new Date(da.getTime() - 64 * GIORNO_MS), new Date(a.getTime() + 64 * GIORNO_MS))
    .flatMap(s => RTU.filter(r => r.longitudine === s.longitudine).map(r => ({ rtu: r, istante: s.istante })));
  const trovate: Rtu[] = [];
  for (let i = 0; i + 1 < ingressi.length; i++) {
    const { rtu, istante: inizio } = ingressi[i];
    const fine = ingressi[i + 1].istante;
    if (inizio < a && fine > da) trovate.push({ id: rtu.id, nome: rtu.nome, rasi: rtu.rasi, convenzione: 'tradizionale', inizio, fine });
  }
  return trovate;
}
