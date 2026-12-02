import fs from 'fs';
import path from 'path';
import { compila, validaCartella } from './valida';

const radice = path.join(__dirname, '..', '..');
const { voci, errori } = validaCartella(path.join(radice, 'knowledge'));

if (errori.length > 0) {
  for (const e of errori) console.error(`✗ ${e.file}: ${e.messaggio}`);
  console.error(`\n${errori.length} voci non valide su ${errori.length + voci.length}.`);
  process.exit(1);
}

const uscita = path.join(radice, 'src', 'kb', 'kb.json');
fs.mkdirSync(path.dirname(uscita), { recursive: true });
fs.writeFileSync(uscita, JSON.stringify(compila(voci), null, 2) + '\n');
console.log(`✓ ${voci.length} voci valide → ${path.relative(radice, uscita)}`);
