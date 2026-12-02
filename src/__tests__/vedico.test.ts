import { ayanamsaLahiri, sankrantiTra, tithiPurnimaAmavasyaTra } from '../lib/vedico';
import { dataNelFuso } from '../lib/calendarioUnificato';

const gradi = (g: number, m: number, s: number) => g + m / 60 + s / 3600;
const scartoSecondi = (a: number, b: number) => Math.abs(a - b) * 3600;

describe('ayanāṃśa Lahiri (Chitrapaksha)', () => {
  it('riproduce la definizione del Calendar Reform Committee: 23°15′00″ il 21 marzo 1956, 0h UT', () => {
    // Calendar Reform Committee (1955), citato in Swiss Ephemeris, §2.8.5 e appendice E.
    expect(scartoSecondi(ayanamsaLahiri(new Date('1956-03-21T00:00:00Z')), gradi(23, 15, 0))).toBeLessThan(1);
  });

  it('riproduce i valori dell’Indian Astronomical Ephemeris 2019', () => {
    // IAE 2019, p. 429, riportati in Swiss Ephemeris, appendice E.
    expect(scartoSecondi(ayanamsaLahiri(new Date('2000-01-01T11:58:55.816Z'), { media: true }), gradi(23, 51, 25.53))).toBeLessThan(0.5);
    expect(scartoSecondi(ayanamsaLahiri(new Date('2019-01-01T00:00:00Z')), gradi(24, 7, 5.99))).toBeLessThan(0.5);
  });

  it('riproduce i valori veri al 1° gennaio 0h UT calcolati con Swiss Ephemeris', () => {
    // https://jagannathhora.com/historical-lahiri-ayanamsa-values-tables/
    expect(scartoSecondi(ayanamsaLahiri(new Date('2024-01-01T00:00:00Z')), gradi(24, 11, 27))).toBeLessThan(1);
    expect(scartoSecondi(ayanamsaLahiri(new Date('2025-01-01T00:00:00Z')), gradi(24, 12, 23))).toBeLessThan(1);
    expect(scartoSecondi(ayanamsaLahiri(new Date('2026-01-01T00:00:00Z')), gradi(24, 13, 19))).toBeLessThan(1);
  });
});

describe('saṅkrānti siderali', () => {
  // Drik Panchang, New Delhi (Asia/Kolkata), Nirayana Sankranti:
  // https://www.drikpanchang.com/sankranti/makar-sankranti-date-time.html?year=2025 → 14 gen 2025, 09:03 IST
  // https://www.drikpanchang.com/sankranti/makar-sankranti-date-time.html?year=2026 → 14 gen 2026, 15:13 IST
  // https://www.drikpanchang.com/sankranti/mesha-sankranti-date-time.html?year=2025 → 14 apr 2025, 03:30 IST
  // Drik non dichiara l’ayanāṃśa né la convenzione per aberrazione e nutazione: con Sole apparente meno ayanāṃśa vero
  // (convenzione Swiss Ephemeris) gli istanti risultano 6–9 minuti prima. Il giorno civile indiano coincide.
  const casi: [string, number, string][] = [
    ['Makara 2025', 270, '2025-01-14T03:33:00Z'],
    ['Makara 2026', 270, '2026-01-14T09:43:00Z'],
    ['Meṣa 2025', 0, '2025-04-13T22:00:00Z']
  ];
  it.each(casi)('%s cade nel giorno indiano pubblicato, entro 10 minuti', (_nome, longitudine, pubblicato) => {
    const atteso = new Date(pubblicato);
    const trovate = sankrantiTra(new Date(atteso.getTime() - 3 * 86400000), new Date(atteso.getTime() + 3 * 86400000));
    expect(trovate).toHaveLength(1);
    expect(trovate[0].longitudine).toBe(longitudine);
    expect(Math.abs(trovate[0].istante.getTime() - atteso.getTime())).toBeLessThan(10 * 60000);
    expect(dataNelFuso(trovate[0].istante, 'Asia/Kolkata')).toBe(dataNelFuso(atteso, 'Asia/Kolkata'));
  });

  it('trova dodici ingressi in un anno, ogni 30° siderali e in ordine', () => {
    const anno = sankrantiTra(new Date('2025-01-01T00:00:00Z'), new Date('2026-01-01T00:00:00Z'));
    expect(anno.map(s => s.longitudine)).toEqual([270, 300, 330, 0, 30, 60, 90, 120, 150, 180, 210, 240]);
    expect(anno.map(s => s.rasi)).toEqual(['Makara', 'Kumbha', 'Mīna', 'Meṣa', 'Vṛṣabha', 'Mithuna', 'Karka', 'Siṃha', 'Kanyā', 'Tulā', 'Vṛścika', 'Dhanu']);
  });
});

describe('pūrṇimā e amāvasyā come intervalli di tithi', () => {
  // Drik Panchang, New Delhi (IST), elenchi 2025:
  // https://www.drikpanchang.com/vrats/purnimasidates.html?year=2025
  // https://www.drikpanchang.com/vrats/amavasyadates.html?year=2025
  const casi: [string, 'purnima' | 'amavasya', string, string][] = [
    ['Kārttika pūrṇimā 2025', 'purnima', '2025-11-04T17:06:00Z', '2025-11-05T13:18:00Z'],
    ['Mārgaśīrṣa pūrṇimā 2025', 'purnima', '2025-12-04T03:07:00Z', '2025-12-04T23:13:00Z'],
    ['Kārttika amāvasyā 2025', 'amavasya', '2025-10-20T10:14:00Z', '2025-10-21T12:24:00Z'],
    ['Mārgaśīrṣa amāvasyā 2025', 'amavasya', '2025-11-19T04:13:00Z', '2025-11-20T06:46:00Z']
  ];
  it.each(casi)('%s inizia e finisce entro 3 minuti dalla fonte', (_nome, tipo, inizio, fine) => {
    const trovati = tithiPurnimaAmavasyaTra(new Date(Date.parse(inizio) - 86400000), new Date(Date.parse(fine) + 86400000));
    expect(trovati).toHaveLength(1);
    expect(trovati[0].tipo).toBe(tipo);
    expect(Math.abs(trovati[0].inizio.getTime() - Date.parse(inizio))).toBeLessThan(3 * 60000);
    expect(Math.abs(trovati[0].fine.getTime() - Date.parse(fine))).toBeLessThan(3 * 60000);
  });

  it('include un tithi già iniziato prima del periodo e non ne aggiunge altri', () => {
    const trovati = tithiPurnimaAmavasyaTra(new Date('2025-11-05T00:00:00Z'), new Date('2025-11-06T00:00:00Z'));
    expect(trovati.map(t => t.tipo)).toEqual(['purnima']);
    expect(tithiPurnimaAmavasyaTra(new Date('2025-11-07T00:00:00Z'), new Date('2025-11-12T00:00:00Z'))).toEqual([]);
  });
});
