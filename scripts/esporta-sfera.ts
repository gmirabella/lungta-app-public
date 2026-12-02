import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const gruppi = new Map<string, { offset: number; data: string }[]>();
for (const file of process.argv.slice(2)) {
  const testo = readFileSync(file, 'utf8');
  for (const match of testo.matchAll(/^report\(.*?\) → (\{.*\})$/gm)) {
    const dato: unknown = JSON.parse(match[1]);
    if (!dato || typeof dato !== 'object') throw new Error('Frammento Spline non valido');
    const p = dato as Record<string, unknown>;
    if (typeof p.name !== 'string' || typeof p.offset !== 'number' || typeof p.data !== 'string') throw new Error('Frammento Spline incompleto');
    const frammenti = gruppi.get(p.name) ?? [];
    frammenti.push({ offset: p.offset, data: p.data });
    gruppi.set(p.name, frammenti);
  }
}
if (gruppi.size !== 13) throw new Error(`Attese 13 mesh, trovate ${gruppi.size}`);
const mesh = [...gruppi].map(([nome, frammenti]) => {
  let testo = '';
  for (const frammento of frammenti.sort((a, b) => a.offset - b.offset)) {
    if (frammento.offset !== testo.length) throw new Error(`Mesh incompleta: ${nome}`);
    testo += frammento.data;
  }
  const dato = JSON.parse(testo) as Record<string, unknown>;
  if (!Array.isArray(dato.vertices) || dato.vertices.length % 3 !== 0 || !dato.vertices.every(v => typeof v === 'number' && Number.isFinite(v))) throw new Error(`Vertici non validi: ${nome}`);
  const quanti = dato.vertices.length / 3;
  if (!Array.isArray(dato.indices) || dato.indices.length % 3 !== 0 || !dato.indices.every(v => Number.isInteger(v) && v >= 0 && v < quanti)) throw new Error(`Indici non validi: ${nome}`);
  return dato;
});
writeFileSync(resolve('src/ui/sintonia/sfera.generated.json'), JSON.stringify(mesh, null, 2) + '\n');
console.log(`Esportate ${mesh.length} mesh Spline complete`);