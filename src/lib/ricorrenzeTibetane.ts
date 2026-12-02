import { dataTibetana, giornoDiOsservanza, losar, MeseTibetano, meseIntercalare, mesiNelPeriodo } from './tibetano';

// Ricorrenze fissate a una data del calendario tibetano Phugpa. La data viene dall'algoritmo di Janson
// (src/lib/tibetano.ts); il significato, breve e attribuito, viene dalla fonte indicata per ciascuna voce.
export interface RicorrenzaPhugpa {
  id: string;
  nome: string;
  /** Mese tibetano per le ricorrenze annuali; assente per quelle di ogni mese e per Losar. */
  mese?: number;
  giorno: number;
  significato: string;
  fonte: { testo: string; url: string };
}
export interface OsservanzaPhugpa {
  ricorrenza: RicorrenzaPhugpa;
  data: string;
  dataTibetana: MeseTibetano & { giorno: number };
  caso: 'regolare' | 'saltato' | 'doppio';
}

const JANSON = { testo: 'S. Janson, Tibetan Calendar Mathematics, Uppsala 2007', url: 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf' };
const CHANTELOUBE = { testo: 'Chanteloube, Special practice days throughout the year', url: 'https://v2.songtsen.org/chanteloube/EN/special_practice_days.php' };
const SAMYE = { testo: 'Samye Mandala, Auspicious Days', url: 'https://www.samyemandala.org/events/category/auspicious-days/' };

export const RICORRENZE_PHUGPA: RicorrenzaPhugpa[] = [
  { id: 'losar', nome: 'Losar, capodanno tibetano', giorno: 1, fonte: JANSON,
    significato: 'Il primo giorno dell’anno tibetano. Secondo Janson si celebra anche quando l’anno si apre con un mese intercalare.' },
  { id: 'chotrul-duchen', nome: 'Chötrul Düchen', mese: 1, giorno: 15, fonte: CHANTELOUBE,
    significato: 'Uno dei quattro grandi Düchen. La fonte lo collega ai quindici giorni di miracoli mostrati dal Buddha.' },
  { id: 'saga-dawa-duchen', nome: 'Saga Dawa Düchen', mese: 4, giorno: 15, fonte: CHANTELOUBE,
    significato: 'Uno dei quattro grandi Düchen. La fonte vi ricorda l’illuminazione e il parinirvāṇa del Buddha.' },
  { id: 'chokhor-duchen', nome: 'Chökhor Düchen', mese: 6, giorno: 4, fonte: CHANTELOUBE,
    significato: 'Uno dei quattro grandi Düchen. La fonte vi ricorda il primo giro della ruota del Dharma, il primo insegnamento del Buddha.' },
  { id: 'lhabab-duchen', nome: 'Lhabab Düchen', mese: 9, giorno: 22, fonte: CHANTELOUBE,
    significato: 'Uno dei quattro grandi Düchen. La fonte vi ricorda la discesa del Buddha Shakyamuni dal cielo di Tuṣita.' },
  { id: 'giorno-8', nome: 'Buddha della Medicina e Tara', giorno: 8, fonte: { testo: 'Samye Mandala, Auspicious Days: Medicine Buddha Day e Tara Day, 8° giorno lunare', url: 'https://www.samyemandala.org/events/category/auspicious-days/' },
    significato: 'L’ottavo giorno di ogni mese lunare. Secondo la fonte è il giorno del Buddha della Medicina e di Tara Verde, colei che libera.' },
  { id: 'giorno-10', nome: 'Giorno di Guru Rinpoche', giorno: 10, fonte: SAMYE,
    significato: 'Il decimo giorno di ogni mese lunare. Secondo la fonte è dedicato a Guru Rinpoche, Padmasambhava.' },
  { id: 'giorno-15', nome: 'Giorno di luna piena', giorno: 15, fonte: CHANTELOUBE,
    significato: 'Nel calendario tibetano la luna piena chiude il quindicesimo giorno lunare. La fonte associa questo giorno al Buddha Amitābha.' },
  { id: 'giorno-25', nome: 'Giorno delle Ḍākinī', giorno: 25, fonte: SAMYE,
    significato: 'Il venticinquesimo giorno di ogni mese lunare. Secondo la fonte è il giorno in cui si riuniscono le ḍākinī della saggezza.' },
  { id: 'giorno-30', nome: 'Giorno di luna nuova', giorno: 30, fonte: SAMYE,
    significato: 'Nel calendario tibetano la luna nuova chiude il trentesimo giorno lunare. Secondo la fonte è il giorno dedicato al Buddha Shakyamuni.' }
];

// Regole di osservanza.
// - Numero saltato → giorno precedente; numero doppio → il primo dei due (Janson §11, che cita Berzin). La regola è
//   dichiarata nel dettaglio dell'evento; Chökhor Düchen 2024 (9 luglio, primo di un giorno doppio) la conferma.
// - Anno con due mesi dallo stesso numero: la ricorrenza annuale cade nel primo, cioè nel mese intercalare.
//   Janson §11 scrive che di solito le feste non cadono nei mesi intercalari, ma senza verifica; le date pubblicate
//   dicono il contrario (Saga Dawa 2016 il 21 maggio, Chötrul 2019 il 19 febbraio, Chökhor 2024 il 9 luglio).
// - Le ricorrenze di ogni mese valgono per ogni mese lunare, intercalari compresi.
export function ricorrenzePhugpa(da: string, a: string): OsservanzaPhugpa[] {
  const osservanze: OsservanzaPhugpa[] = [];
  const aggiungi = (ricorrenza: RicorrenzaPhugpa, mese: MeseTibetano, giorno: number) => {
    const { data, caso } = giornoDiOsservanza(mese, giorno);
    if (data >= da && data < a) osservanze.push({ ricorrenza, data, caso, dataTibetana: { ...mese, giorno } });
  };
  const mesi = mesiNelPeriodo(da, a);
  // Losar: il giorno dopo la fine del 12° mese regolare (Janson §8); può essere il giorno 2 o un mese intercalare.
  for (const anno of new Set(mesi.map(m => m.anno))) {
    const data = losar(anno);
    const t = dataTibetana(data);
    const dataTib = { anno: t.anno, mese: t.mese, meseIntercalare: t.meseIntercalare, giorno: t.giorno };
    if (data >= da && data < a) osservanze.push({ ricorrenza: RICORRENZE_PHUGPA[0], data, caso: 'regolare', dataTibetana: dataTib });
  }
  for (const mese of mesi) {
    for (const r of RICORRENZE_PHUGPA) {
      if (r.id === 'losar') continue;
      if (r.mese === undefined) aggiungi(r, mese, r.giorno);
      else if (r.mese === mese.mese && (mese.meseIntercalare || meseIntercalare(mese.anno) !== mese.mese)) aggiungi(r, mese, r.giorno);
    }
  }
  return osservanze.sort((x, y) => x.data.localeCompare(y.data) || x.ricorrenza.id.localeCompare(y.ricorrenza.id));
}
