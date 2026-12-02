import { stimaFase } from '../lib/fase';

const durate = { durataCiclo: 28, durataFlusso: 5 };
const giorno = (g: number) => new Date(2026, 9, g, 9);

describe('stimaFase', () => {
  it('nei giorni del flusso è mestruale', () => {
    expect(stimaFase('2026-10-01', giorno(1), durate)).toBe('mestruale');
    expect(stimaFase('2026-10-01', giorno(5), durate)).toBe('mestruale');
  });

  it('dopo il flusso e prima della finestra ovulatoria è follicolare', () => {
    expect(stimaFase('2026-10-01', giorno(6), durate)).toBe('follicolare');
    expect(stimaFase('2026-10-01', giorno(13), durate)).toBe('follicolare');
  });

  it('attorno al giorno durataCiclo - 14 è ovulatoria', () => {
    expect(stimaFase('2026-10-01', giorno(14), durate)).toBe('ovulatoria');
    expect(stimaFase('2026-10-01', giorno(16), durate)).toBe('ovulatoria');
  });

  it('dopo la finestra ovulatoria è luteale, anche oltre la durata prevista', () => {
    expect(stimaFase('2026-10-01', giorno(17), durate)).toBe('luteale');
    expect(stimaFase('2026-10-01', giorno(31), durate)).toBe('luteale');
  });

  it('segue durate diverse da quelle predefinite', () => {
    const lunghe = { durataCiclo: 35, durataFlusso: 6 };
    expect(stimaFase('2026-10-01', giorno(6), lunghe)).toBe('mestruale');
    expect(stimaFase('2026-10-01', giorno(21), lunghe)).toBe('ovulatoria');
  });

  it('senza un inizio segnato, o con un inizio nel futuro, non stima nulla', () => {
    expect(stimaFase(null, giorno(10), durate)).toBeNull();
    expect(stimaFase('2026-10-20', giorno(10), durate)).toBeNull();
  });
});
