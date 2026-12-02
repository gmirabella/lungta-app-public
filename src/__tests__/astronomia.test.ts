import { calcolaTithi, prossimaLunaPiena } from '../lib/astronomia';

const ORA = 60 * 60 * 1000;
// Fasi verificabili su timeanddate.com/moon/phases
const LUNA_NUOVA = new Date('2024-10-02T18:49:00Z').getTime();
const LUNA_PIENA = new Date('2024-10-17T11:26:00Z').getTime();

describe('calcolaTithi', () => {
  it('un\'ora dopo la luna nuova è il tithi 1, crescente', () => {
    expect(calcolaTithi(new Date(LUNA_NUOVA + ORA))).toMatchObject({ tithi: 1, fase: 'crescente', giornoLunare: 1 });
  });

  it('un\'ora prima della luna nuova è il tithi 30, calante', () => {
    expect(calcolaTithi(new Date(LUNA_NUOVA - ORA))).toMatchObject({ tithi: 30, fase: 'calante', giornoLunare: 30 });
  });

  it('un\'ora prima della luna piena è il tithi 15, crescente', () => {
    expect(calcolaTithi(new Date(LUNA_PIENA - ORA))).toMatchObject({ tithi: 15, fase: 'crescente', giornoLunare: 15 });
  });

  it('un\'ora dopo la luna piena è il tithi 16, calante', () => {
    expect(calcolaTithi(new Date(LUNA_PIENA + ORA))).toMatchObject({ tithi: 16, fase: 'calante', giornoLunare: 16 });
  });
});

describe('prossimaLunaPiena', () => {
  it('dal 2024-10-05 trova la luna piena del 17 ottobre entro pochi minuti', () => {
    const trovata = prossimaLunaPiena(new Date('2024-10-05T00:00:00Z'));
    expect(trovata).not.toBeNull();
    expect(Math.abs(trovata!.getTime() - LUNA_PIENA)).toBeLessThan(5 * 60 * 1000);
  });
});
