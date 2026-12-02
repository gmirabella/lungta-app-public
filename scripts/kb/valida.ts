import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import YAML from 'yaml';
import { SEGNAPOSTO, voce, Voce } from './schema';

export interface ErroreVoce {
  file: string;
  messaggio: string;
}

function fileMarkdown(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return fileMarkdown(p);
    return e.name.endsWith('.md') && e.name !== 'README.md' ? [p] : [];
  });
}

export function validaCartella(dir: string): { voci: Voce[]; errori: ErroreVoce[] } {
  const voci: Voce[] = [];
  const errori: ErroreVoce[] = [];
  for (const p of fileMarkdown(dir)) {
    const file = path.relative(dir, p);
    const blocco = fs.readFileSync(p, 'utf8').match(/^---\n([\s\S]*?)\n---/);
    if (!blocco) {
      errori.push({ file, messaggio: 'frontmatter mancante' });
      continue;
    }
    let dati: unknown;
    try {
      dati = YAML.parse(blocco[1]);
    } catch (e) {
      errori.push({ file, messaggio: `YAML non valido: ${(e as Error).message.split('\n')[0]}` });
      continue;
    }
    const esito = voce.safeParse(dati);
    if (!esito.success) {
      errori.push({ file, messaggio: esito.error.issues.map(descriviProblema).join('; ') });
      continue;
    }
    if (esito.data.stato !== 'DA_VERIFICARE' && JSON.stringify(esito.data).includes(SEGNAPOSTO)) {
      errori.push({ file, messaggio: `${SEGNAPOSTO} ammesso solo con stato DA_VERIFICARE` });
      continue;
    }
    if (voci.some(v => v.id === esito.data.id)) {
      errori.push({ file, messaggio: `id duplicato: ${esito.data.id}` });
      continue;
    }
    voci.push(esito.data);
  }
  return { voci, errori };
}

export function compila(voci: Voce[]): { versione: string; voci: Voce[] } {
  const versione = createHash('sha256').update(JSON.stringify(voci)).digest('hex').slice(0, 16);
  return { versione, voci };
}

function descriviProblema(problema: { path: PropertyKey[]; message: string; keys?: string[] }): string {
  const campo = problema.path.map(String).join('.');
  const extra = problema.keys?.length ? ` (${problema.keys.join(', ')})` : '';
  return `${campo || 'voce'}: ${problema.message}${extra}`;
}
