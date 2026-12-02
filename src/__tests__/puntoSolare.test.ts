import { puntoSolare } from '../lib/astronomia';

const MINUTO = 60 * 1000;

// Istanti verificabili su timeanddate.com/calendar/seasons.html (UTC)
describe('puntoSolare', () => {
  it("dal 1° marzo 2026 il prossimo punto è l'equinozio di primavera del 20 marzo, 14:46 UTC", () => {
    const p = puntoSolare(new Date('2026-03-01T12:00:00Z'));
    expect(p.prossimo).toBe('equinozio_primavera');
    expect(Math.abs(p.data.getTime() - Date.parse('2026-03-20T14:46:00Z'))).toBeLessThan(5 * MINUTO);
  });

  it('dal 1° giugno 2026 il prossimo punto è il solstizio d\'estate del 21 giugno, 08:24 UTC', () => {
    const p = puntoSolare(new Date('2026-06-01T12:00:00Z'));
    expect(p.prossimo).toBe('solstizio_estate');
    expect(Math.abs(p.data.getTime() - Date.parse('2026-06-21T08:24:00Z'))).toBeLessThan(5 * MINUTO);
  });

  it('dal 1° dicembre 2026 il prossimo punto è il solstizio d\'inverno del 21 dicembre, 20:50 UTC', () => {
    const p = puntoSolare(new Date('2026-12-01T12:00:00Z'));
    expect(p.prossimo).toBe('solstizio_inverno');
    expect(Math.abs(p.data.getTime() - Date.parse('2026-12-21T20:50:00Z'))).toBeLessThan(5 * MINUTO);
  });

  it('dal 30 ottobre 2026 il prossimo punto è il giorno intermedio a 225°, il 7 novembre', () => {
    const p = puntoSolare(new Date('2026-10-30T12:00:00Z'));
    expect(p.prossimo).toBe('intermedio_autunno');
    expect(p.data.toISOString().slice(0, 10)).toBe('2026-11-07');
  });

  it('conta i giorni mancanti per giorno di calendario locale', () => {
    expect(puntoSolare(new Date(2026, 9, 30, 23, 30)).traGiorni).toBe(8);
  });

  it('il giorno stesso del punto, prima dell\'istante, mancano zero giorni', () => {
    const p = puntoSolare(new Date(2026, 11, 21, 8, 0));
    expect(p.prossimo).toBe('solstizio_inverno');
    expect(p.traGiorni).toBe(0);
  });
});
