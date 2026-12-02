import { COPERTURA_PHUGPA, dataTibetana, giorniIrregolari, losar, meseIntercalare } from '../lib/tibetano';

// Fonte di tutti gli oracoli di questo file, salvo dove indicato:
// S. Janson, "Tibetan Calendar Mathematics", Uppsala 2007, rev. 2014/2022.
// https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf

// Janson, Tabella 1: Losar (versione Phugpa) dal 1927 al 2046.
const LOSAR_TABELLA_1 = `1927-03-04 1928-02-22 1929-02-10 1930-03-01 1931-02-18 1932-02-07 1933-02-25 1934-02-14 1935-02-04 1936-02-23
1937-02-12 1938-03-03 1939-02-20 1940-02-09 1941-02-26 1942-02-16 1943-02-05 1944-02-24 1945-02-13 1946-03-04
1947-02-21 1948-02-10 1949-02-28 1950-02-17 1951-02-07 1952-02-26 1953-02-14 1954-02-04 1955-02-23 1956-02-12
1957-03-02 1958-02-19 1959-02-08 1960-02-27 1961-02-16 1962-02-05 1963-02-24 1964-02-14 1965-03-04 1966-02-21
1967-02-10 1968-02-29 1969-02-17 1970-02-07 1971-02-26 1972-02-15 1973-03-05 1974-02-22 1975-02-11 1976-03-01
1977-02-19 1978-02-08 1979-02-27 1980-02-17 1981-02-05 1982-02-24 1983-02-13 1984-03-03 1985-02-20 1986-02-09
1987-02-28 1988-02-18 1989-02-07 1990-02-26 1991-02-15 1992-03-05 1993-02-22 1994-02-11 1995-03-02 1996-02-19
1997-02-08 1998-02-27 1999-02-17 2000-02-06 2001-02-24 2002-02-13 2003-03-03 2004-02-21 2005-02-09 2006-02-28
2007-02-18 2008-02-07 2009-02-25 2010-02-14 2011-03-05 2012-02-22 2013-02-11 2014-03-02 2015-02-19 2016-02-09
2017-02-27 2018-02-16 2019-02-05 2020-02-24 2021-02-12 2022-03-03 2023-02-21 2024-02-10 2025-02-28 2026-02-18
2027-02-07 2028-02-26 2029-02-14 2030-03-05 2031-02-22 2032-02-12 2033-03-02 2034-02-19 2035-02-09 2036-02-27
2037-02-15 2038-03-06 2039-02-23 2040-02-13 2041-03-03 2042-02-21 2043-02-10 2044-02-29 2045-02-17 2046-02-06`.split(/\s+/);

const giornoPrima = (data: string) => new Date(Date.parse(`${data}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

describe('calendario Phugpa (Janson 2007)', () => {
  it('riproduce i 120 Losar della Tabella 1', () => {
    expect(LOSAR_TABELLA_1).toHaveLength(120);
    for (const data of LOSAR_TABELLA_1) expect(`${data.slice(0, 4)}:${losar(Number(data.slice(0, 4)))}`).toBe(`${data.slice(0, 4)}:${data}`);
  });

  it('il giorno di Losar è il primo giorno dell’anno e quello prima chiude il dodicesimo mese', () => {
    for (const data of LOSAR_TABELLA_1.slice(1)) {
      const anno = Number(data.slice(0, 4));
      const primo = dataTibetana(data);
      expect(primo).toMatchObject({ anno, mese: 1 });
      expect(primo.giorno).toBeLessThanOrEqual(2);
      // Il giorno 30 può essere saltato (Janson §8): l'ultimo giorno dell'anno è allora il 29.
      const ultimo = dataTibetana(giornoPrima(data));
      expect(ultimo).toMatchObject({ anno: anno - 1, mese: 12, meseIntercalare: false });
      expect(ultimo.giorno).toBeGreaterThanOrEqual(29);
    }
  });

  it('converte le date dell’intestazione del lavoro di Janson', () => {
    // "31 December, 2007 (Sunday 23, month 11, Fire–Pig year)" e le due revisioni.
    expect(dataTibetana('2007-12-31')).toMatchObject({ anno: 2007, mese: 11, giorno: 23, meseIntercalare: false });
    expect(dataTibetana('2014-01-08')).toMatchObject({ anno: 2013, mese: 11, giorno: 8, meseIntercalare: false });
    expect(dataTibetana('2022-02-13')).toMatchObject({ anno: 2021, mese: 12, giorno: 12, meseIntercalare: false });
  });

  it('nel 2000 Losar cade nel primo giorno del primo mese intercalare (nota 28)', () => {
    expect(dataTibetana('2000-02-06')).toMatchObject({ anno: 2000, mese: 1, giorno: 1, meseIntercalare: true });
  });

  it('colloca i mesi intercalari della Tabella 7', () => {
    const tabella7: Record<number, number | null> = {
      2000: 1, 2001: null, 2002: 10, 2003: null, 2004: null, 2005: 6, 2006: null, 2007: null, 2008: 3, 2009: null,
      2010: 11, 2011: null, 2012: null, 2013: 8, 2014: null, 2015: null, 2016: 4, 2017: null, 2018: null, 2019: 1, 2020: null
    };
    for (const [anno, mese] of Object.entries(tabella7)) expect(`${anno}:${meseIntercalare(Number(anno))}`).toBe(`${anno}:${mese}`);
  });

  it('riporta i giorni doppi e saltati del 2012 (Tabella 8, colonna Phugpa)', () => {
    const tabella8: Record<number, { doppi: number[]; saltati: number[] }> = {
      1: { doppi: [5], saltati: [19] }, 2: { doppi: [9, 27], saltati: [12, 25] }, 3: { doppi: [], saltati: [17] },
      4: { doppi: [3], saltati: [10] }, 5: { doppi: [29], saltati: [13] }, 6: { doppi: [], saltati: [6] },
      7: { doppi: [25], saltati: [9] }, 8: { doppi: [], saltati: [1] }, 9: { doppi: [20], saltati: [5, 29] },
      10: { doppi: [], saltati: [] }, 11: { doppi: [13], saltati: [3, 27] }, 12: { doppi: [17], saltati: [21] }
    };
    for (const [mese, atteso] of Object.entries(tabella8)) expect({ mese, ...giorniIrregolari(2012, Number(mese)) }).toEqual({ mese, ...atteso });
  });

  it('un giorno doppio etichetta due giorni civili consecutivi e il primo è segnato come aggiunto', () => {
    // 2012, mese 1: il giorno 5 è doppio (Tabella 8).
    const giorni = Array.from({ length: 40 }, (_, i) => new Date(Date.parse('2012-02-22T00:00:00Z') + i * 86400000).toISOString().slice(0, 10)).map(dataTibetana);
    const quinti = giorni.filter(g => g.anno === 2012 && g.mese === 1 && g.giorno === 5);
    expect(quinti.map(g => g.giornoDoppio)).toEqual(['primo', 'secondo']);
    expect(giorni.some(g => g.mese === 1 && g.giorno === 19)).toBe(false);
  });

  it('fuori dalla copertura dichiarata non calcola', () => {
    // Copertura: gli anni tibetani della Tabella 1, dal Losar 1927 alla fine del 2046.
    expect(COPERTURA_PHUGPA.da).toBe('1927-03-04');
    expect(dataTibetana(giornoPrima(COPERTURA_PHUGPA.a))).toMatchObject({ anno: 2046, mese: 12, giorno: 30 });
    expect(() => dataTibetana(giornoPrima(COPERTURA_PHUGPA.da))).toThrow(RangeError);
    expect(() => dataTibetana(COPERTURA_PHUGPA.a)).toThrow(RangeError);
    expect(() => losar(1926)).toThrow(RangeError);
    expect(() => losar(2047)).toThrow(RangeError);
  });
});
