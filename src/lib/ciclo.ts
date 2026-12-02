import { connessioneCiclo } from './connessione';
import { chiaveGiorno } from './data';
import { FaseCiclo, stimaFase } from './fase';
import { leggiImpostazioni, salvaImpostazioni } from './impostazioni';
import { QUALITA_CICLO, qualitaDelMomento } from './qualita';

export class ErroreDataCiclo extends Error {}

function verificaData(data: string): void {
  const [anno, mese, giorno] = data.split('-').map(Number);
  const bisestile = anno % 4 === 0 && (anno % 100 !== 0 || anno % 400 === 0);
  const giorni = [31, bisestile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || anno < 1 || mese < 1 || mese > 12 || giorno < 1 || giorno > giorni[mese - 1]) {
    throw new ErroreDataCiclo('La data deve essere un giorno valido nel formato YYYY-MM-DD.');
  }
  if (data > chiaveGiorno(new Date())) throw new ErroreDataCiclo('La data non può essere futura.');
}

export async function segnaInizioCiclo(data: string): Promise<void> {
  verificaData(data);
  const db = await connessioneCiclo();
  await db.withTransactionAsync(async () => {
    await db.runAsync('INSERT OR IGNORE INTO inizio_ciclo (data) VALUES (?)', [data]);
    await salvaImpostazioni({ cercandoAttivamente: false });
  });
}

// Il valore atteso impedisce che un modulo aperto prima di un ripristino corregga un altro record.
export async function correggiUltimoInizioCiclo(data: string, precedente: string | null): Promise<void> {
  verificaData(data);
  const db = await connessioneCiclo();
  await db.withTransactionAsync(async () => {
    const ultimo = await ultimoInizioCiclo();
    if (ultimo !== precedente) throw new ErroreDataCiclo('L’ultimo inizio è cambiato nel frattempo: la correzione riparte dalla data aggiornata nelle Impostazioni.');
    if (data === ultimo) return;
    if (ultimo === null) {
      await db.runAsync('INSERT INTO inizio_ciclo (data) VALUES (?)', [data]);
    } else {
      const esistente = await db.getFirstAsync<{ data: string }>('SELECT data FROM inizio_ciclo WHERE data = ?', [data]);
      if (esistente) throw new ErroreDataCiclo('Questa data è già presente nello storico.');
      const penultimo = await db.getFirstAsync<{ data: string }>('SELECT data FROM inizio_ciclo WHERE data < ? ORDER BY data DESC LIMIT 1', [ultimo]);
      if (penultimo && data <= penultimo.data) throw new ErroreDataCiclo('La data dell’ultimo inizio deve essere successiva a quella precedente nello storico.');
      await db.runAsync('UPDATE inizio_ciclo SET data = ? WHERE data = ?', [data, ultimo]);
    }
  });
}

export async function ultimoInizioCiclo(): Promise<string | null> {
  const db = await connessioneCiclo();
  const riga = await db.getFirstAsync<{ data: string }>('SELECT data FROM inizio_ciclo ORDER BY data DESC LIMIT 1');
  return riga?.data ?? null;
}

export async function momentoDelCiclo(
  oggi: Date,
  qualita: Record<FaseCiclo, string> = QUALITA_CICLO
): Promise<string | null> {
  const [inizio, impostazioni] = await Promise.all([ultimoInizioCiclo(), leggiImpostazioni()]);
  return qualitaDelMomento(stimaFase(inizio, oggi, impostazioni), qualita);
}
