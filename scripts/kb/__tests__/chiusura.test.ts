import kb from '../../../src/kb/kb.json';
import { domandeApprovate } from '../../../src/lib/squilibri';
import { etichetteApprovate, VoceKb } from '../../../src/lib/consiglio';

it('rende disponibili cinque domande documentate e tutte le otto zone della KB reale', () => {
  const voci = kb.voci as unknown as VoceKb[];
  expect(domandeApprovate(voci)).toHaveLength(5);
  expect(etichetteApprovate(voci).zone).toHaveLength(8);
});
