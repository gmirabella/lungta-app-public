import kb from '../kb/kb.json';

interface Riferimento {
  tipo_voce: string; id: string; stato: string;
  fonte?: { testo: string; url?: string };
}
const riferimento = (kb.voci as unknown as Riferimento[]).find(v => v.tipo_voce === 'riferimento' && v.id === 'rtu-rosenberg' && v.stato === 'verificato');

// Date civili della tabella dell'autrice, registrata in knowledge/ayurveda/ritmi/rtu-rosenberg.md.
// L'estremità `a` è esclusa: un giorno di confine appartiene a un solo periodo.
const PERIODI = [
  { id: 'vasanta', nome: 'Vasanta', periodo: 'primavera', mese: '02' },
  { id: 'grisma', nome: 'Grīṣma', periodo: 'prima estate', mese: '04' },
  { id: 'varsa', nome: 'Varṣā', periodo: 'tarda estate', mese: '06' },
  { id: 'sarad', nome: 'Śarad', periodo: 'autunno', mese: '08' },
  { id: 'hemanta', nome: 'Hemanta', periodo: 'primo inverno', mese: '10' },
  { id: 'sisira', nome: 'Śiśira', periodo: 'tardo inverno', mese: '12' }
] as const;

export function rtuRosenbergTra(da: string, a: string) {
  const fonte = riferimento?.fonte;
  if (!fonte?.url?.startsWith('https://') || da >= a) return [];
  const periodi = [];
  for (let anno = Number(da.slice(0, 4)) - 1; anno <= Number(a.slice(0, 4)); anno++) {
    for (let i = 0; i < PERIODI.length; i++) {
      const rtu = PERIODI[i], dopo = PERIODI[(i + 1) % PERIODI.length];
      const inizio = `${String(anno).padStart(4, '0')}-${rtu.mese}-22`;
      const fine = `${String(anno + (i === PERIODI.length - 1 ? 1 : 0)).padStart(4, '0')}-${dopo.mese}-22`;
      if (inizio < a && fine > da) periodi.push({ id: rtu.id, nome: rtu.nome, periodo: rtu.periodo, da: inizio, a: fine, fonte });
    }
  }
  return periodi;
}
