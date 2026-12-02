import { percorsoLuna } from '../ui/luna';

const flag = (d: string) => d.match(/A [\d.]+ [\d.]+ 0 0 (\d) /g)!.map(a => a.slice(-2, -1));

describe('percorsoLuna', () => {
  it('luna crescente sottile: lato destro illuminato, terminatore verso destra', () => {
    expect(flag(percorsoLuna(45, 50, 50, 10))).toEqual(['1', '0']);
  });

  it('gibbosa crescente: terminatore verso sinistra', () => {
    expect(flag(percorsoLuna(135, 50, 50, 10))).toEqual(['1', '1']);
  });

  it('gibbosa calante: lato sinistro illuminato, terminatore verso destra', () => {
    expect(flag(percorsoLuna(225, 50, 50, 10))).toEqual(['0', '0']);
  });

  it('luna piena: il terminatore ha lo stesso raggio del disco', () => {
    expect(percorsoLuna(180, 50, 50, 10)).toContain('A 10 10 0 0 0 50 40');
  });
});
