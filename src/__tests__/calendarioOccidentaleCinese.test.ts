import { ingressiTropicali, SEGNI_TROPICALI } from '../lib/calendarioOccidentale';
import { dataNelFuso } from '../lib/calendarioUnificato';
import { TERMINI_SOLARI, terminiSolari } from '../lib/terminiSolari';

const MINUTO = 60_000;
const anno = (a: number) => [new Date(Date.UTC(a, 0, 1)), new Date(Date.UTC(a + 1, 0, 1))] as const;

describe('ingressi del Sole nei segni tropicali', () => {
  it('l’equinozio di marzo e il solstizio di giugno 2025 coincidono con USNO', () => {
    // USNO, Earth's Seasons 2025 (https://aa.usno.navy.mil/api/seasons?year=2025): 20 marzo 09:01 UT, 21 giugno 02:42 UT.
    const ingressi = ingressiTropicali(...anno(2025));
    const ariete = ingressi.find(i => i.segno.nome === 'Ariete')!;
    const cancro = ingressi.find(i => i.segno.nome === 'Cancro')!;
    expect(ariete.longitudine).toBe(0);
    expect(Math.abs(ariete.istante.getTime() - Date.parse('2025-03-20T09:01:00Z'))).toBeLessThan(2 * MINUTO);
    expect(cancro.longitudine).toBe(90);
    expect(Math.abs(cancro.istante.getTime() - Date.parse('2025-06-21T02:42:00Z'))).toBeLessThan(2 * MINUTO);
  });

  it('trova dodici ingressi in un anno, in ordine e con il segno giusto', () => {
    const ingressi = ingressiTropicali(...anno(2025));
    expect(ingressi).toHaveLength(12);
    expect(ingressi.map(i => i.segno.nome)).toEqual(['Acquario', 'Pesci', 'Ariete', 'Toro', 'Gemelli', 'Cancro', 'Leone', 'Vergine', 'Bilancia', 'Scorpione', 'Sagittario', 'Capricorno']);
    for (const i of ingressi) expect(SEGNI_TROPICALI[i.longitudine / 30]).toBe(i.segno);
  });

  it('l’ingresso in Scorpione del 2024 cade dopo mezzanotte a Milano', () => {
    // JPL Horizons, Sole geocentrico, longitudine eclittica apparente: 210° fra 22:14 e 22:15 UT del 22 ottobre 2024.
    const [scorpione] = ingressiTropicali(new Date('2024-10-20T00:00:00Z'), new Date('2024-10-25T00:00:00Z'));
    expect(scorpione.segno.nome).toBe('Scorpione');
    expect(Math.abs(scorpione.istante.getTime() - Date.parse('2024-10-22T22:14:46Z'))).toBeLessThan(MINUTO);
    expect(dataNelFuso(scorpione.istante, 'Europe/Rome')).toBe('2024-10-23');
    expect(dataNelFuso(scorpione.istante, 'UTC')).toBe('2024-10-22');
  });
});

// Hong Kong Observatory, Gregorian-Lunar Calendar Conversion Table 2025 e 2026 (T2025e.txt, T2025c.txt, T2026e.txt):
// giorno civile del termine in ora di Hong Kong.
const HANZI = ['小寒', '大寒', '立春', '雨水', '驚蟄', '春分', '清明', '穀雨', '立夏', '小滿', '芒種', '夏至', '小暑', '大暑', '立秋', '處暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];
const HKO_2025 = ['01-05', '01-20', '02-03', '02-18', '03-05', '03-20', '04-04', '04-20', '05-05', '05-21', '06-05', '06-21', '07-07', '07-22', '08-07', '08-23', '09-07', '09-23', '10-08', '10-23', '11-07', '11-22', '12-07', '12-21'];
const HKO_2026 = ['01-05', '01-20', '02-04', '02-18', '03-05', '03-20', '04-05', '04-20', '05-05', '05-21', '06-05', '06-21', '07-07', '07-23', '08-07', '08-23', '09-07', '09-23', '10-08', '10-23', '11-07', '11-22', '12-07', '12-22'];

describe('24 termini solari', () => {
  it.each([[2025, HKO_2025], [2026, HKO_2026]])('nel %i coincidono con le date e i nomi dell’Hong Kong Observatory', (a, date) => {
    const termini = terminiSolari(...anno(a));
    expect(termini.map(t => [dataNelFuso(t.istante, 'Asia/Hong_Kong'), t.termine.hanzi]))
      .toEqual(date.map((d, i) => [`${a}-${d}`, HANZI[i]]));
  });

  it('ogni termine è a un multiplo di 15° e ha nome in pinyin e in italiano', () => {
    expect(TERMINI_SOLARI).toHaveLength(24);
    expect(TERMINI_SOLARI[0]).toMatchObject({ hanzi: '春分', pinyin: 'Chūnfēn', italiano: 'Equinozio di primavera' });
    expect(TERMINI_SOLARI[21]).toMatchObject({ hanzi: '立春', pinyin: 'Lìchūn', italiano: 'Inizio della primavera' });
    for (const t of terminiSolari(...anno(2025))) {
      expect(t.longitudine % 15).toBe(0);
      expect(TERMINI_SOLARI[t.longitudine / 15]).toBe(t.termine);
    }
  });

  it('Lìdōng 2024 cade il 6 novembre a Milano e il 7 a Hong Kong', () => {
    // JPL Horizons: 225° fra 22:20 e 22:21 UT del 6 novembre 2024. HKO T2024e: Winter Commences il 7 novembre.
    const [lidong] = terminiSolari(new Date('2024-11-05T00:00:00Z'), new Date('2024-11-09T00:00:00Z'));
    expect(lidong.termine.pinyin).toBe('Lìdōng');
    expect(Math.abs(lidong.istante.getTime() - Date.parse('2024-11-06T22:20:06Z'))).toBeLessThan(MINUTO);
    expect(dataNelFuso(lidong.istante, 'Europe/Rome')).toBe('2024-11-06');
    expect(dataNelFuso(lidong.istante, 'Asia/Hong_Kong')).toBe('2024-11-07');
  });
});
