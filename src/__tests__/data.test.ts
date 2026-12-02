import { chiaveGiorno, dataEstesa } from '../lib/data';

describe('chiaveGiorno', () => {
  it('usa la data locale, non quella UTC', () => {
    expect(chiaveGiorno(new Date(2026, 9, 30, 0, 30))).toBe('2026-10-30');
  });

  it('aggiunge gli zeri a mese e giorno', () => {
    expect(chiaveGiorno(new Date(2027, 0, 5, 12))).toBe('2027-01-05');
  });
});

describe('dataEstesa', () => {
  it('scrive giorno della settimana, giorno e mese in italiano', () => {
    expect(dataEstesa(new Date(2026, 9, 29))).toBe('giovedì 29 ottobre');
  });
});
