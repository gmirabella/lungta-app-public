import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { utf8ToBytes } from '@noble/hashes/utils.js';
import { getRandomBytes } from 'expo-crypto';

export interface ParametriScrypt {
  N: number;
  r: number;
  p: number;
}

// 64 MiB di memoria per la derivazione: costosa per un attacco, sostenibile su un telefono.
export const SCRYPT_PREDEFINITO: ParametriScrypt = { N: 2 ** 16, r: 8, p: 1 };

interface FileBackup {
  formato: 'lungta-backup';
  versione: 1;
  scrypt: ParametriScrypt & { sale: string };
  iv: string;
  dati: string;
}

const inBase64 = (b: Uint8Array) => btoa(Array.from(b, c => String.fromCharCode(c)).join(''));
const daBase64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

function chiave(passphrase: string, sale: Uint8Array, { N, r, p }: ParametriScrypt) {
  return scryptAsync(utf8ToBytes(passphrase.normalize('NFC')), sale, { N, r, p, dkLen: 32 });
}

export async function cifra(testo: string, passphrase: string, parametri = SCRYPT_PREDEFINITO): Promise<string> {
  const sale = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const k = await chiave(passphrase, sale, parametri);
  const dati = gcm(k, iv).encrypt(utf8ToBytes(testo));
  const file: FileBackup = {
    formato: 'lungta-backup',
    versione: 1,
    scrypt: { ...parametri, sale: inBase64(sale) },
    iv: inBase64(iv),
    dati: inBase64(dati)
  };
  return JSON.stringify(file);
}

export class ErroreBackup extends Error {
  constructor(readonly codice: 'formato' | 'non_leggibile') {
    super(codice === 'formato' ? 'Il file non è un backup di Lung-ta.' : 'Passphrase errata o file danneggiato.');
  }
}

const scryptAccettabile = (s: Partial<ParametriScrypt> | undefined) =>
  !!s && Number.isInteger(s.N) && s.N! >= 2 && s.N! <= 2 ** 17 && Number.isInteger(s.r) && s.r! >= 1 && s.r! <= 16 &&
  Number.isInteger(s.p) && s.p! >= 1 && s.p! <= 4;

function leggiFile(contenuto: string): FileBackup {
  try {
    const file = JSON.parse(contenuto);
    if (file?.formato === 'lungta-backup' && file.versione === 1 && scryptAccettabile(file.scrypt)) return file;
  } catch {}
  throw new ErroreBackup('formato');
}

export async function decifra(contenuto: string, passphrase: string): Promise<string> {
  const file = leggiFile(contenuto);
  try {
    const k = await chiave(passphrase, daBase64(file.scrypt.sale), file.scrypt);
    const testo = gcm(k, daBase64(file.iv)).decrypt(daBase64(file.dati));
    return new TextDecoder('utf-8', { fatal: true }).decode(testo);
  } catch {
    throw new ErroreBackup('non_leggibile');
  }
}
