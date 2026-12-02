import { etichetteApprovate } from '@/lib/consiglio';
import { VOCI_KB } from '@/lib/consiglioDelGiorno';
import { scenaGalassia } from '@/ui/sintonia/galassia';
import { profiloPulsante } from '@/ui/sintonia/formePulsanti';

it('compone la sfera mantenendo forma e materiale di ogni emozione, in ordine canonico', () => {
  const crea = (require('../ui/sintonia/galassia') as { scenaSfera?: (ids: string[]) => { emozioni: { id: string; peso: number }[] } }).scenaSfera;
  expect(crea).toEqual(expect.any(Function));
  if (!crea) return;
  const scena = crea(['stato-rabbia', 'stato-ansia', 'stato-rabbia']);
  expect(scena.emozioni.map(e => e.id)).toEqual(['stato-ansia', 'stato-rabbia']);
  expect(scena.emozioni.map(e => e.peso)).toEqual([0.5, 0.5]);
  expect(crea(['stato-ansia', 'stato-rabbia'])).toEqual(scena);
  expect(crea([]).emozioni).toEqual([]);
});

it('conserva offline la mesh originale completa e il gradiente Spline', () => {
  const geometria = (require('../ui/sintonia/sfera') as { geometriaSfera?: (id: string) => { vertices: number[]; indices: number[]; colors: string[] } }).geometriaSfera;
  expect(geometria).toEqual(expect.any(Function));
  if (!geometria) return;
  const rabbia = geometria('stato-rabbia');
  expect(rabbia.vertices).toHaveLength(165);
  expect(rabbia.indices).toHaveLength(240);
  expect(rabbia.vertices.slice(-3)).toEqual([7, 20, 0]);
  expect(rabbia.colors).toEqual(['#5e1f2c', '#d9553f', '#f7b48a']);
});

it('senza sensazioni mostra la galassia di partenza del file Spline', () => {
  expect(scenaGalassia([])).toEqual({
    parametri: { bracci: 2, avvolgimento: 8.2, raggio: 128, dispersione: 0.3, spessore: 9, barra: 1, inclinazioneX: 0.46, inclinazioneZ: -0.4, esponente: 0.85, sogliaNucleo: 0.14, scalaNucleo: 1.36 },
    palette: ['#f8f0e0', '#f0b0a0', '#8fa8e0']
  });
});

it('dà a ogni sensazione approvata una galassia propria, colorata come il suo pulsante', () => {
  const stati = etichetteApprovate(VOCI_KB).stati;
  expect(stati.length).toBeGreaterThan(1);
  const scene = stati.map(e => scenaGalassia([e.id]));
  for (const [i, e] of stati.entries()) expect(scene[i].palette[1]).toBe(profiloPulsante(e.id).colore);
  const forme = new Set(scene.map(s => JSON.stringify(s.parametri)));
  expect(forme.size).toBe(stati.length);
  expect(forme.has(JSON.stringify(scenaGalassia([]).parametri))).toBe(false);
});

it('fonde più sensazioni in una sola galassia mediata, qualunque sia l’ordine dei tocchi', () => {
  const ansia = scenaGalassia(['stato-ansia']), paura = scenaGalassia(['stato-paura']), dubbio = scenaGalassia(['stato-dubbio']);
  const fusa = scenaGalassia(['stato-ansia', 'stato-paura', 'stato-dubbio']);
  expect(scenaGalassia(['stato-dubbio', 'stato-ansia', 'stato-paura'])).toEqual(fusa);
  expect(fusa.parametri.raggio).toBeCloseTo((ansia.parametri.raggio + paura.parametri.raggio + dubbio.parametri.raggio) / 3);
  expect(fusa.parametri.inclinazioneX).toBeCloseTo((ansia.parametri.inclinazioneX + paura.parametri.inclinazioneX + dubbio.parametri.inclinazioneX) / 3);
  expect(Number.isInteger(fusa.parametri.bracci)).toBe(true);
  expect(fusa.parametri.bracci).toBeGreaterThanOrEqual(2);
  const canale = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  for (let i = 0; i < 3; i++) expect(canale(fusa.palette[1], i)).toBeCloseTo((canale(ansia.palette[1], i) + canale(paura.palette[1], i) + canale(dubbio.palette[1], i)) / 3, -0.5);
});
