import { cifra, decifra, ErroreBackup, ParametriScrypt, SCRYPT_PREDEFINITO } from './cifra';
import { esportaDati, ripristinaDati } from './dati';

export async function creaBackup(passphrase: string, parametri: ParametriScrypt = SCRYPT_PREDEFINITO): Promise<string> {
  return cifra(JSON.stringify(await esportaDati()), passphrase, parametri);
}

export async function ripristinaBackup(contenuto: string, passphrase: string): Promise<void> {
  const testo = await decifra(contenuto, passphrase);
  let istantanea: unknown;
  try {
    istantanea = JSON.parse(testo);
  } catch {
    throw new ErroreBackup('formato');
  }
  await ripristinaDati(istantanea);
}
