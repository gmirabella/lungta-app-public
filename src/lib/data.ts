const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];

const dueCifre = (n: number) => String(n).padStart(2, '0');

export function chiaveGiorno(d: Date): string {
  return `${d.getFullYear()}-${dueCifre(d.getMonth() + 1)}-${dueCifre(d.getDate())}`;
}

export function dataEstesa(d: Date): string {
  return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
}

export function giornoEMese(chiave: string): string {
  const [, m, g] = chiave.split('-').map(Number);
  return `${g} ${MESI[m - 1]}`;
}

export function nomeMese(d: Date): string {
  return `${MESI[d.getMonth()]} ${d.getFullYear()}`;
}

export function intervalloGiorni(primo: Date, ultimo: Date): string {
  if (primo.getMonth() === ultimo.getMonth()) return `${primo.getDate()} – ${ultimo.getDate()} ${MESI[ultimo.getMonth()]}`;
  return `${primo.getDate()} ${MESI[primo.getMonth()]} – ${ultimo.getDate()} ${MESI[ultimo.getMonth()]}`;
}
