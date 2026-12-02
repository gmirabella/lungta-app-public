import { getDocumentAsync } from 'expo-document-picker';
import { Directory, File } from 'expo-file-system';
import { chiaveGiorno } from '../data';

// Il selettore di sistema di Android permette di scegliere anche una cartella di Google Drive, senza OAuth.
export async function salvaFileBackup(contenuto: string): Promise<void> {
  const cartella = await Directory.pickDirectoryAsync();
  const file = cartella.createFile(`lungta-backup-${chiaveGiorno(new Date())}.json`, 'application/json');
  await file.write(contenuto);
}

export async function leggiFileBackup(): Promise<string | null> {
  const scelta = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (scelta.canceled) return null;
  return new File(scelta.assets[0].uri).text();
}
