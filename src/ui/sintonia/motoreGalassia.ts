import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type { ParametriGalassia, ScenaGalassia } from './galassia';

export interface OpzioniGalassia { pausa: boolean; ridotto: boolean; sospesa: boolean }
export interface MotoreGalassia {
  imposta(scena: ScenaGalassia): void;
  opzioni(nuove: Partial<OpzioniGalassia>): void;
  ferma(): void;
}
type Rgb = [number, number, number];

// Misure, moto e transizioni vengono dallo script della scena Spline "Lung-ta · Pulsanti delle emozioni".
const TOT = 960, STELLE = 320, VELO = 320, OPACHE = TOT + STELLE, PASSO = 12;
const CAMERA = [0, 4, 810] as const, DUR = 1.5;
const LUCE = [-220, 300, 450], COLORE_LUCE: Rgb = [1, 0.949, 0.871], COLORE_STELLE: Rgb = [0.973, 0.941, 0.878];
const fr = (x: number) => x - Math.floor(x);
const h = (g: number, s: number) => fr(Math.sin(g * 12.9898 + s * 78.233) * 43758.5453);
const liscia = (p: number) => p * p * p * (p * (6 * p - 15) + 10);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const limita = (x: number) => Math.min(1, Math.max(0, x));
const rgb = (c: string): Rgb => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) as Rgb;

function particella(g: number, P: ParametriGalassia, out: Float32Array) {
  const L = g % 3;
  let t = Math.pow(h(g, 7), P.esponente);
  t = L === 0 ? t * 0.38 : L === 1 ? 0.12 + t * 0.62 : 0.4 + t * 0.6;
  const braccio = Math.floor(h(g, 14) * P.bracci);
  const a = t * P.avvolgimento + braccio * 2 * Math.PI / P.bracci + (h(g, 8) - 0.5) * (P.dispersione + t * 0.7);
  const r = 8 + t * P.raggio;
  const barra = t < 0.22 ? P.barra : 1;
  const x = Math.cos(a) * r * 1.1 * barra, y = (h(g, 9) - 0.5) * P.spessore * (1 - t * 0.5), z = Math.sin(a) * r;
  const cx = Math.cos(P.inclinazioneX), sx = Math.sin(P.inclinazioneX);
  const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
  const cz = Math.cos(P.inclinazioneZ), sz = Math.sin(P.inclinazioneZ);
  out[g * 3] = x * cz - y1 * sz; out[g * 3 + 1] = x * sz + y1 * cz; out[g * 3 + 2] = z1;
  return t < P.sogliaNucleo ? P.scalaNucleo : 1;
}

// Il moto continuo (deriva, oscillazione, scintillio, comparsa e ricomposizione) è calcolato qui, sulla GPU:
// a riposo il telefono manda solo il tempo. Tipi: 0-2 strati della galassia, 3 stelle, 4 velo.
const VS = `#version 300 es
layout(location=0) in vec2 aAngolo; layout(location=1) in vec3 aDa; layout(location=2) in vec3 aMeta;
layout(location=3) in vec2 aTempi; layout(location=4) in vec4 aSeme;
uniform mat4 uProiezione; uniform vec3 uCamera; uniform float uTempo; uniform float uMT;
uniform vec3 uPalette[3]; uniform vec3 uStelle;
out vec2 vUv; out vec4 vColore; out vec3 vCentro; out float vRaggio;
float liscia(float p) { return p * p * p * (p * (6.0 * p - 15.0) + 10.0); }
void main() {
  float t = uTempo, tipo = aSeme.x, r, schiaccia = 1.0;
  vec3 c; vec4 col;
  if (tipo > 2.5 && tipo < 3.5) {
    float k = liscia(clamp((t - aSeme.z) / 1.6, 0.0, 1.0));
    r = aTempi.y * (0.65 + 0.35 * sin(t * aSeme.w + aSeme.y * 3.1)) * k * 2.2;
    c = aMeta + vec3(sin(t * 0.05 + aSeme.y) * 2.0, 0.0, 0.0);
    col = vec4(uStelle, 1.0);
  } else {
    float p = clamp((uMT - aTempi.x) / 1.5, 0.0, 1.0);
    vec3 m = mix(aDa, aMeta, liscia(p));
    float sp = sin(3.14159265 * p), ca = cos(sp * 0.28), sa = sin(sp * 0.28), ph = aSeme.y, w = t * 0.28;
    vec3 q = vec3(m.x * ca + m.z * sa + sin(w + ph) * 1.8, m.y + sin(w * 0.8 + ph * 1.3) * 1.8, -m.x * sa + m.z * ca + cos(w * 0.7 + ph) * 1.8);
    float yaw = sin(t * 0.21) * 0.09, cy = cos(yaw), sy = sin(yaw), ks = 1.0 + 0.012 * sin(t * 0.45);
    c = vec3((q.x * cy + q.z * sy) * ks + sin(t * 0.17) * 3.0, q.y * ks + 4.0 + sin(t * 0.29) * 3.0, (-q.x * sy + q.z * cy) * ks);
    float intro = liscia(clamp(t - aSeme.z, 0.0, 1.0));
    if (tipo > 3.5) {
      float rr = min(1.0, length(m.xy) / 150.0);
      r = (6.0 + 6.0 * (1.0 - rr * 0.4)) * liscia(min(1.0, intro)) * (1.0 - 0.3 * sp) * 2.2;
      c += vec3(aTempi.y, aSeme.w, -80.0);
      col = vec4(uPalette[0], 0.04); schiaccia = 0.8;
    } else {
      float tw = 0.85 + 0.25 * sin(t * aSeme.w + ph / 1.7);
      r = aTempi.y * intro * (1.0 - 0.35 * sp) * tw * 2.2;
      col = vec4(uPalette[int(tipo)], 1.0);
    }
  }
  vec3 v = c - uCamera; vUv = aAngolo; vColore = col; vCentro = v; vRaggio = r;
  gl_Position = uProiezione * vec4(v + vec3(aAngolo * r * vec2(1.0, schiaccia), 0.0), 1.0);
}`;
// Sfere vere disegnate su un quadrato: normale, luce direzionale calda e profondità per pixel, con bordo morbido.
const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec4 vColore; in vec3 vCentro; in float vRaggio;
uniform mat4 uProiezione; uniform vec3 uLuce; uniform vec3 uColoreLuce;
out vec4 colore;
void main() {
  float d2 = dot(vUv, vUv); if (d2 > 1.0 || vRaggio <= 0.0) discard;
  float d = sqrt(d2); float bordo = 1.0 - smoothstep(1.0 - 2.0 * fwidth(d), 1.0, d);
  vec3 n = vec3(vUv, sqrt(1.0 - d2));
  float diffusa = max(dot(n, uLuce), 0.0);
  float speculare = pow(max(dot(n, normalize(uLuce + vec3(0.0, 0.0, 1.0))), 0.0), 28.0) * 0.18;
  vec3 c = min(vColore.rgb * (0.6 + 0.55 * diffusa * uColoreLuce) + speculare * uColoreLuce, 1.0);
  vec4 clip = uProiezione * vec4(vCentro + n * vRaggio, 1.0); gl_FragDepth = clip.z / clip.w * 0.5 + 0.5;
  float a = vColore.a * bordo; colore = vec4(c * a, a);
}`;

export function avviaGalassia(
  gl: ExpoWebGLRenderingContext, misure: { larghezza: number; altezza: number }, scena: ScenaGalassia, iniziali: OpzioniGalassia,
  tempo: { adesso(): number; fotogramma(f: (t: number) => void): void }
): MotoreGalassia | null {
  const compila = (tipo: number, sorgente: string) => {
    const s = gl.createShader(tipo);
    if (!s) return null;
    gl.shaderSource(s, sorgente); gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    gl.deleteShader(s);
    return null;
  };
  const vs = compila(gl.VERTEX_SHADER, VS), fs = compila(gl.FRAGMENT_SHADER, FS), prog = gl.createProgram();
  if (!vs || !fs || !prog) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (prog) gl.deleteProgram(prog);
    return null;
  }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteProgram(prog);
    return null;
  }
  gl.detachShader(prog, vs); gl.detachShader(prog, fs);
  gl.deleteShader(vs); gl.deleteShader(fs);
  const u = (nome: string) => gl.getUniformLocation(prog, nome);
  const uProiezione = u('uProiezione'), uCamera = u('uCamera'), uTempo = u('uTempo'), uMT = u('uMT');
  const uPalette = u('uPalette[0]'), uStelle = u('uStelle'), uLuce = u('uLuce'), uColoreLuce = u('uColoreLuce');

  const vao = gl.createVertexArray(), quadrato = gl.createBuffer();
  const dati = new Float32Array((OPACHE + VELO) * PASSO), istanze = gl.createBuffer();
  if (!vao || !quadrato || !istanze) {
    if (vao) gl.deleteVertexArray(vao);
    if (quadrato) gl.deleteBuffer(quadrato);
    if (istanze) gl.deleteBuffer(istanze);
    gl.deleteProgram(prog);
    return null;
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadrato);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, istanze);
  gl.bufferData(gl.ARRAY_BUFFER, dati.byteLength, gl.DYNAMIC_DRAW);
  for (let a = 1; a <= 4; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); }
  const puntatori = (primo: number) => {
    const o = primo * PASSO * 4;
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, PASSO * 4, o);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, PASSO * 4, o + 12);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, PASSO * 4, o + 24);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, PASSO * 4, o + 32);
  };

  // Scala della scena Spline, ridotta solo quanto serve perché la galassia più ampia resti nel riquadro.
  const { larghezza: W, altezza: H } = misure;
  const f = Math.min(1.15, W / 340, H / 314) * CAMERA[2], vicino = 70, lontano = 3000;
  const proiezione = new Array<number>(16).fill(0);
  proiezione[0] = f / (W / 2); proiezione[5] = f / (H / 2);
  proiezione[10] = (lontano + vicino) / (vicino - lontano); proiezione[11] = -1;
  proiezione[14] = 2 * lontano * vicino / (vicino - lontano);
  const lunghezzaLuce = Math.hypot(LUCE[0], LUCE[1], LUCE[2]);
  gl.useProgram(prog);
  gl.uniformMatrix4fv(uProiezione, false, proiezione);
  gl.uniform3f(uCamera, CAMERA[0], CAMERA[1], CAMERA[2]);
  gl.uniform3f(uLuce, LUCE[0] / lunghezzaLuce, LUCE[1] / lunghezzaLuce, LUCE[2] / lunghezzaLuce);
  gl.uniform3f(uColoreLuce, COLORE_LUCE[0], COLORE_LUCE[1], COLORE_LUCE[2]);
  gl.uniform3f(uStelle, COLORE_STELLE[0], COLORE_STELLE[1], COLORE_STELLE[2]);

  const mete = new Float32Array(TOT * 3), da = new Float32Array(TOT * 3);
  const scala = new Float32Array(TOT), ritardo = new Float32Array(TOT);
  const costruisci = (P: ParametriGalassia) => { for (let g = 0; g < TOT; g++) scala[g] = particella(g, P, mete); };
  costruisci(scena.parametri); da.set(mete);
  const colori = scena.palette.map(rgb);
  const paletteUniforme = new Float32Array(9);
  let coloriMeta = scena.palette.map(rgb);
  const opzioni = { ...iniziali };
  let mT = 99, t = opzioni.ridotto ? 4 : 0, ultimo = tempo.adesso(), inCorso = false, fermato = false, daCaricare = true;
  const fermo = () => opzioni.pausa || opzioni.ridotto || opzioni.sospesa;

  // Le sfere opache si ordinano dal fondo secondo la meta: i bordi morbidi si fondono senza aloni.
  const ordine = Array.from({ length: OPACHE }, (_, i) => i);
  const profondita = (i: number) => (i < TOT ? mete[i * 3 + 2] : -230);
  const scrivi = (n: number, valori: number[]) => { dati.set(valori, n * PASSO); };
  const carica = () => {
    ordine.sort((a, b) => profondita(a) - profondita(b));
    ordine.forEach((i, n) => {
      if (i >= TOT) {
        const s = i - TOT, x = (h(s, 70) - 0.5) * 1160, y = (h(s, 71) - 0.5) * 620 - 17;
        scrivi(n, [x, y, -230, x, y, -230, 0, 0.16 + Math.pow(h(s, 73), 3) * 0.5, 3, s, 0.4 + h(s, 72) * 1.8, 0.5 + h(s, 74) * 1.1]);
      } else {
        const k = i * 3, base = (0.26 + Math.pow(h(i, 20), 3.2) * 1.5) * 1.45 * scala[i];
        scrivi(n, [da[k], da[k + 1], da[k + 2], mete[k], mete[k + 1], mete[k + 2], ritardo[i], base, i % 3, i * 1.7, h(i, 41) * 0.8, 0.6 + (i % 7) * 0.12]);
      }
    });
    for (let v = 0; v < VELO; v++) {
      const g = v * 3, k = g * 3;
      scrivi(OPACHE + v, [da[k], da[k + 1], da[k + 2], mete[k], mete[k + 1], mete[k + 2], ritardo[g], (h(g, 61) - 0.5) * 34, 4, g * 1.7, h(g, 41) * 0.8, (h(g, 62) - 0.5) * 20]);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, istanze);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dati);
    daCaricare = false;
  };

  const disegna = (dt: number) => {
    if (daCaricare) carica();
    const kc = fermo() ? 1 : 1 - Math.exp(-dt * 1.8);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) colori[i][j] = lerp(colori[i][j], coloriMeta[i][j], kc);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.uniform1f(uTempo, t); gl.uniform1f(uMT, mT);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) paletteUniforme[i * 3 + j] = colori[i][j];
    gl.uniform3fv(uPalette, paletteUniforme);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);
    puntatori(0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, OPACHE);
    // Come in Spline, le sfere del velo scrivono la profondità: si coprono a vicenda invece di sommarsi.
    puntatori(OPACHE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, VELO);
    gl.endFrameEXP();
  };

  const fotogramma = (adesso: number) => {
    inCorso = false;
    if (fermato) return;
    const dt = Math.min(0.05, (adesso - ultimo) / 1000);
    ultimo = adesso;
    if (!fermo()) { t += dt; mT += dt; }
    disegna(dt);
    if (!fermo()) richiedi();
  };
  const richiedi = () => { if (!inCorso && !fermato) { inCorso = true; tempo.fotogramma(fotogramma); } };
  richiedi();

  return {
    imposta(nuova) {
      // La ricomposizione parte da dove le particelle sono adesso, anche a metà di un cambio precedente.
      for (let g = 0; g < TOT; g++) {
        const e = liscia(limita((mT - ritardo[g]) / DUR)), k = g * 3;
        for (let j = 0; j < 3; j++) da[k + j] = lerp(da[k + j], mete[k + j], e);
      }
      costruisci(nuova.parametri);
      coloriMeta = nuova.palette.map(rgb);
      mT = 0;
      for (let g = 0; g < TOT; g++) ritardo[g] = Math.min(1, Math.hypot(mete[g * 3], mete[g * 3 + 1]) / 170) * 0.5 + h(g, 41) * 0.2;
      if (fermo()) { da.set(mete); mT = 99; }
      daCaricare = true;
      richiedi();
    },
    opzioni(nuove) {
      Object.assign(opzioni, nuove);
      if (opzioni.ridotto) { t = Math.max(t, 4); da.set(mete); mT = 99; daCaricare = true; }
      ultimo = tempo.adesso();
      richiedi();
    },
    ferma() {
      if (fermato) return;
      fermato = true;
      gl.deleteBuffer(quadrato);
      gl.deleteBuffer(istanze);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    }
  };
}
