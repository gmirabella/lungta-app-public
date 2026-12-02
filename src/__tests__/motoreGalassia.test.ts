import { scenaGalassia } from '@/ui/sintonia/galassia';
import { avviaGalassia, OpzioniGalassia } from '@/ui/sintonia/motoreGalassia';

// Contesto GL finto: le costanti valgono 1, i metodi restituiscono oggetti vuoti.
// Si registrano caricamenti di particelle, disegni, uniform per nome e fotogrammi presentati.
function glFinto({ shaderValidi = true } = {}) {
  const caricamenti: Float32Array[] = [], disegni: number[] = [], uniform: Record<string, number[]> = {};
  const risorseRilasciate: string[] = [];
  const uniformRichieste: string[] = [];
  let presentati = 0;
  const registra = (nome: unknown, v: number) => { (uniform[String(nome)] ??= []).push(v); };
  const gl = new Proxy({ drawingBufferWidth: 780, drawingBufferHeight: 640 }, {
    get: (bersaglio, k) => {
      if (k in bersaglio) return bersaglio[k as keyof typeof bersaglio];
      if (k === 'bufferSubData') return (_t: unknown, _o: unknown, dati: Float32Array) => { caricamenti.push(dati.slice()); };
      if (k === 'drawArraysInstanced') return (_m: unknown, _p: unknown, _n: unknown, istanze: number) => { disegni.push(istanze); };
      if (k === 'endFrameEXP') return () => { presentati++; };
      if (k === 'deleteBuffer' || k === 'deleteVertexArray' || k === 'deleteProgram') return () => { risorseRilasciate.push(k); };
      if (k === 'getShaderParameter' || k === 'getProgramParameter') return () => shaderValidi;
      if (k === 'getUniformLocation') return (_p: unknown, nome: string) => { uniformRichieste.push(nome); return nome; };
      if (k === 'uniform1f') return registra;
      if (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k)) return 1;
      return () => ({});
    }
  });
  return { gl: gl as never, caricamenti, disegni, uniform, uniformRichieste, risorseRilasciate, presentati: () => presentati };
}

function avvia(opzioni: OpzioniGalassia = { pausa: false, ridotto: false, sospesa: false }, gl = glFinto()) {
  const coda: ((t: number) => void)[] = [];
  let adesso = 0;
  const motore = avviaGalassia(gl.gl, { larghezza: 390, altezza: 320 }, scenaGalassia([]), opzioni, {
    adesso: () => adesso, fotogramma: f => { coda.push(f); }
  });
  const avanza = (ms: number) => { adesso += ms; const f = coda.splice(0); f.forEach(x => x(adesso)); return f.length; };
  return { motore, avanza, ...gl };
}

// Ogni particella: partenza (xyz), meta (xyz), ritardo, base, tipo e tre semi. Tipi 0-2: strati della galassia.
const PASSO = 12;
function altezza(dati: Float32Array, campo: 'da' | 'meta') {
  const y = campo === 'da' ? 1 : 4;
  let alto = -Infinity, basso = Infinity;
  for (let i = 0; i < dati.length / PASSO; i++) if (dati[i * PASSO + 8] < 3) {
    alto = Math.max(alto, dati[i * PASSO + y]); basso = Math.min(basso, dati[i * PASSO + y]);
  }
  return alto - basso;
}

it('disegna le 960 particelle con le stelle, poi il velo, e presenta il fotogramma', () => {
  const { avanza, disegni, presentati } = avvia();
  avanza(16);
  expect(disegni).toEqual([960 + 320, 320]);
  expect(presentati()).toBe(1);
});

it('risolve la palette GLSL tramite il primo elemento dell’array uniform', () => {
  expect(avvia().uniformRichieste).toContain('uPalette[0]');
});

it('se gli shader non compilano non parte, così l’app può farne a meno', () => {
  expect(avvia(undefined, glFinto({ shaderValidi: false })).motore).toBeNull();
});

it('a riposo carica le particelle una sola volta e a ogni fotogramma manda solo il tempo', () => {
  const { avanza, caricamenti, uniform } = avvia();
  for (let i = 0; i < 120; i++) avanza(16);
  expect(caricamenti).toHaveLength(1);
  const tempi = uniform.uTempo;
  expect(tempi).toHaveLength(120);
  expect(tempi.at(-1)!).toBeCloseTo(120 * 0.016, 3);
});

it('una nuova scena si carica una volta, parte da dov’erano le particelle e si ricompone in circa un secondo e mezzo', () => {
  const { motore, avanza, caricamenti, uniform } = avvia();
  for (let i = 0; i < 300; i++) avanza(16);
  const inclinata = altezza(caricamenti[0], 'meta');
  motore!.imposta(scenaGalassia(['stato-paura']));
  avanza(16);
  expect(caricamenti).toHaveLength(2);
  expect(altezza(caricamenti[1], 'da')).toBeCloseTo(inclinata, 3);
  expect(altezza(caricamenti[1], 'meta')).toBeGreaterThan(inclinata * 1.5);
  expect(uniform.uMT.at(-1)!).toBeLessThan(0.1);
  for (let i = 0; i < 140; i++) avanza(16);
  expect(uniform.uMT.at(-1)!).toBeGreaterThan(2.2);
  expect(caricamenti).toHaveLength(2);
});

it.each(['pausa', 'ridotto', 'sospesa'] as const)('con %s il moto si ferma, ma un cambio di sensazioni si vede subito', opzione => {
  const { motore, avanza, disegni, caricamenti, uniform } = avvia();
  for (let i = 0; i < 300; i++) avanza(16);
  motore!.opzioni({ [opzione]: true });
  expect(avanza(16)).toBe(1);
  const fermo = disegni.length;
  expect(avanza(16)).toBe(0);
  expect(disegni).toHaveLength(fermo);
  motore!.imposta(scenaGalassia(['stato-paura']));
  expect(avanza(16)).toBe(1);
  expect(altezza(caricamenti.at(-1)!, 'meta')).toBeGreaterThan(altezza(caricamenti[0], 'meta') * 1.5);
  expect(uniform.uMT.at(-1)!).toBeGreaterThan(2.2);
  expect(avanza(16)).toBe(0);
  motore!.opzioni({ [opzione]: false });
  expect(avanza(16)).toBe(1);
  expect(avanza(16)).toBe(1);
});

it('una volta fermato non chiede altri fotogrammi', () => {
  const { motore, avanza } = avvia();
  avanza(16);
  motore!.ferma();
  avanza(16);
  expect(avanza(16)).toBe(0);
  motore!.imposta(scenaGalassia(['stato-ansia']));
  expect(avanza(16)).toBe(0);
});

it('rilascia buffer, VAO e programma quando si ferma', () => {
  const { motore, risorseRilasciate } = avvia();
  motore!.ferma();
  expect(risorseRilasciate.sort()).toEqual(['deleteBuffer', 'deleteBuffer', 'deleteProgram', 'deleteVertexArray'].sort());
});
