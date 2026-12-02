// Calendario tibetano, versione Phugpa (in uso dal 1447, oggi la più diffusa).
// Algoritmo da S. Janson, "Tibetan Calendar Mathematics", Uppsala 2007 (rev. 2014, 2022),
// https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf
// Riferimenti alle formule: §5 (mese vero e mesi intercalari), §6 (giorni saltati e doppi),
// §7 (funzioni astronomiche), §8 (funzioni calendariali), §11 (ricorrenze).
//
// Scelte dichiarate:
// - epoca E1987 (β* = 0), usata dall'almanacco Men-Tsee-Khang; ogni epoca dà lo stesso calendario (§7);
// - incremento giornaliero dell'anomalia lunare a2 = 1/28, il valore dell'almanacco (§7, Osservazione 14),
//   non il valore 7.24 di Henning: i due calendari differiscono in media un giorno ogni 4100;
// - aritmetica razionale esatta (BigInt), perché la parte intera della data vera decide il giorno.
// Il giorno tibetano va da alba ad alba; le date civili restituite sono quelle del calendario pubblicato
// e non vengono riconvertite nel fuso del dispositivo.

interface Q { n: bigint; d: bigint }
const mcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; while (b) [a, b] = [b, a % b]; return a; };
const q = (n: bigint | number, d: bigint | number = 1n): Q => {
  let nn = BigInt(n), dd = BigInt(d);
  if (dd < 0n) { nn = -nn; dd = -dd; }
  const g = mcd(nn, dd) || 1n;
  return { n: nn / g, d: dd / g };
};
const somma = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const diff = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
const per = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const parteIntera = (a: Q): bigint => { const r = a.n / a.d; return a.n % a.d !== 0n && a.n < 0n ? r - 1n : r; };
const frazione = (a: Q) => diff(a, q(parteIntera(a)));

// Costanti Phugpa, epoca E1987 (Janson, (5.6), (5.18), (7.2)-(7.16)).
const Y0 = 1987, BETA_STELLA = 0, BETA = 184;
const M1 = q(167025, 5656), M2 = q(11135, 11312), M0 = somma(q(2446914), q(135, 707));
const S1 = q(65, 804), S2 = q(13, 4824), S0 = q(0);
const A1 = q(253, 3528), A2 = q(1, 28), A0 = q(38, 49);

// Tabelle (7.18) e (7.21), estese per simmetria su un giro intero.
const LUNA = [0, 5, 10, 15, 19, 22, 24, 25];
const SOLE = [0, 6, 10, 11];
const lunaTab = (i: number): number => i <= 7 ? LUNA[i] : i <= 14 ? LUNA[14 - i] : -lunaTab(i - 14);
const soleTab = (i: number): number => i <= 3 ? SOLE[i] : i <= 6 ? SOLE[6 - i] : -soleTab(i - 6);
const interpola = (tab: (i: number) => number, x: Q): Q => {
  const i = Number(parteIntera(x));
  return somma(q(tab(i)), per(frazione(x), q(tab(i + 1) - tab(i))));
};

// Data vera alla fine del giorno lunare d del mese con conteggio vero n (7.22): la parte intera è il JD.
function dataVera(n: number, d: number): Q {
  const media = somma(somma(per(q(n), M1), per(q(d), M2)), M0);
  const sole = somma(somma(per(q(n), S1), per(q(d), S2)), S0);
  const anomalia = somma(somma(per(q(n), A1), per(q(d), A2)), A0);
  const equLuna = interpola(lunaTab, per(q(28), frazione(anomalia)));
  const equSole = interpola(soleTab, per(q(12), frazione(diff(sole, q(1, 4)))));
  return diff(somma(media, per(equLuna, q(1, 60))), per(equSole, q(1, 60)));
}
const jdFine = (n: number, d: number) => Number(parteIntera(dataVera(n, d)));

const modulo = (a: number, m: number) => ((a % m) + m) % m;
const mesiSolari = (anno: number, mese: number) => 12 * (anno - Y0) + mese - 3;
const haIntercalare = (anno: number, mese: number) => [48, 49].includes(modulo(2 * mesiSolari(anno, mese) + BETA_STELLA, 65));

// Conteggio vero del mese (5.10).
function conteggioMese(anno: number, mese: number, intercalare: boolean): number {
  return Math.floor((67 * mesiSolari(anno, mese) + BETA_STELLA + 17) / 65) - (intercalare ? 1 : 0);
}
// Problema inverso (5.19)-(5.22).
function meseDaConteggio(n: number) {
  const x = Math.ceil((65 * n + BETA) / 67);
  return { anno: Math.ceil(x / 12) - 1 + Y0, mese: modulo(x - 1, 12) + 1, meseIntercalare: [1, 2].includes(modulo(65 * n + BETA, 67)) };
}

// Giorni civili come JD a mezzogiorno, senza fusi: 1970-01-01 è JD 2440588.
const jdDaGiorno = (giorno: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(giorno)) throw new RangeError(`Data non valida: ${giorno}`);
  const ms = Date.parse(`${giorno}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== giorno) throw new RangeError(`Data non valida: ${giorno}`);
  return ms / 86400000 + 2440588;
};
const giornoDaJd = (jd: number) => new Date((jd - 2440588) * 86400000).toISOString().slice(0, 10);

export interface MeseTibetano { anno: number; mese: number; meseIntercalare: boolean }
export interface DataTibetana extends MeseTibetano { giorno: number; giornoDoppio: 'primo' | 'secondo' | null }

interface Mese extends MeseTibetano { n: number; primo: number; fine: number[] }
function costruisciMese(n: number): Mese {
  const fine = [jdFine(n - 1, 30)];
  for (let d = 1; d <= 30; d++) fine.push(jdFine(n, d));
  return { ...meseDaConteggio(n), n, primo: fine[0] + 1, fine };
}

// Copertura: gli anni tibetani della Tabella 1 di Janson (1927-2046), confrontati nei test.
const ANNO_MIN = 1927, ANNO_MAX = 2046;
const losarSenzaControllo = (anno: number) => giornoDaJd(jdFine(conteggioMese(anno - 1, 12, false), 30) + 1);
export const COPERTURA_PHUGPA = { da: losarSenzaControllo(ANNO_MIN), a: losarSenzaControllo(ANNO_MAX + 1) } as const;

function controllaAnno(anno: number) {
  if (!Number.isInteger(anno) || anno < ANNO_MIN || anno > ANNO_MAX) throw new RangeError(`Anno tibetano fuori copertura: ${anno}`);
}

// Losar: il giorno dopo l'ultimo giorno del 12° mese regolare dell'anno precedente (§8).
export function losar(anno: number): string {
  controllaAnno(anno);
  return losarSenzaControllo(anno);
}

export function meseIntercalare(anno: number): number | null {
  controllaAnno(anno);
  for (let mese = 1; mese <= 12; mese++) if (haIntercalare(anno, mese)) return mese;
  return null;
}

// Regola di §6: un giorno civile prende il numero del giorno lunare che finisce in esso (il primo, se sono due);
// se nessuno finisce, prende il numero del giorno seguente e diventa il primo di un giorno doppio.
function etichetta(mese: Mese, jd: number): DataTibetana | null {
  if (jd < mese.primo || jd > mese.fine[30]) return null;
  const giorno = mese.fine.findIndex((f, d) => d > 0 && f >= jd);
  const giornoDoppio = mese.fine[giorno] > jd ? 'primo' : mese.fine[giorno - 1] < jd - 1 ? 'secondo' : null;
  return { anno: mese.anno, mese: mese.mese, meseIntercalare: mese.meseIntercalare, giorno, giornoDoppio };
}

function meseDelGiorno(jd: number): Mese {
  const stima = Math.floor(Number(parteIntera(per(diff(q(jd), M0), q(M1.d, M1.n)))));
  for (const n of [stima, stima + 1, stima - 1]) {
    const mese = costruisciMese(n);
    if (jd >= mese.primo && jd <= mese.fine[30]) return mese;
  }
  throw new Error(`Mese tibetano non trovato per JD ${jd}`);
}

function controllaGiorno(giorno: string) {
  const jd = jdDaGiorno(giorno);
  if (giorno < COPERTURA_PHUGPA.da || giorno >= COPERTURA_PHUGPA.a) throw new RangeError(`Data fuori copertura Phugpa: ${giorno}`);
  return jd;
}

export function dataTibetana(giorno: string): DataTibetana {
  const jd = controllaGiorno(giorno);
  return etichetta(meseDelGiorno(jd), jd)!;
}

function mese(anno: number, numero: number, intercalare: boolean): Mese {
  controllaAnno(anno);
  if (intercalare && !haIntercalare(anno, numero)) throw new RangeError(`Il mese ${numero} del ${anno} non è intercalare`);
  return costruisciMese(conteggioMese(anno, numero, intercalare));
}

export function giorniIrregolari(anno: number, numero: number, intercalare = false): { doppi: number[]; saltati: number[] } {
  const { fine } = mese(anno, numero, intercalare);
  const doppi: number[] = [], saltati: number[] = [];
  for (let d = 1; d <= 30; d++) {
    if (fine[d] === fine[d - 1]) saltati.push(d);
    else if (fine[d] - fine[d - 1] > 1) doppi.push(d);
  }
  return { doppi, saltati };
}

// Mesi tibetani che hanno almeno un giorno civile nel periodo [da, a), limitati alla copertura.
export function mesiNelPeriodo(da: string, a: string): MeseTibetano[] {
  jdDaGiorno(da); jdDaGiorno(a);
  const inizio = da < COPERTURA_PHUGPA.da ? COPERTURA_PHUGPA.da : da;
  const fine = a > COPERTURA_PHUGPA.a ? COPERTURA_PHUGPA.a : a;
  if (inizio >= fine) return [];
  const mesi: MeseTibetano[] = [];
  const ultimo = jdDaGiorno(fine) - 1;
  for (let m = meseDelGiorno(jdDaGiorno(inizio)); m.primo <= ultimo; m = costruisciMese(m.n + 1)) {
    mesi.push({ anno: m.anno, mese: m.mese, meseIntercalare: m.meseIntercalare });
  }
  return mesi;
}

// Giorno civile in cui si osserva una ricorrenza fissata a un giorno tibetano (Janson §11, che cita Berzin):
// se il numero è saltato, il giorno precedente; se è doppio, il primo dei due.
export function giornoDiOsservanza(m: MeseTibetano, giorno: number): { data: string; caso: 'regolare' | 'saltato' | 'doppio' } {
  if (!Number.isInteger(giorno) || giorno < 1 || giorno > 30) throw new RangeError(`Giorno tibetano non valido: ${giorno}`);
  const { fine } = mese(m.anno, m.mese, m.meseIntercalare);
  if (fine[giorno] === fine[giorno - 1]) return { data: giornoDaJd(fine[giorno]), caso: 'saltato' };
  const jd = fine[giorno - 1] + 1;
  return { data: giornoDaJd(jd), caso: jd < fine[giorno] ? 'doppio' : 'regolare' };
}
