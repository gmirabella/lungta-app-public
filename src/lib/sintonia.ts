import * as SQLite from 'expo-sqlite';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { ammessePerSintonia, candidatePerSintonia, DatiDelGiorno, Etichetta, etichetteApprovate, oggiDellaRichiesta, periodoDellaRichiesta, VoceKb } from './consiglio';
import { datiDelGiorno, VOCI_KB } from './consiglioDelGiorno';
import { chiaveGiorno } from './data';
import { KNOWLEDGE } from './kb';
import { SCHEMA_CHECK_IN } from './checkIn';
import { chiediSintonia, type AmbitoSintonia, type RichiestaSintonia, type RispostaSintonia } from './workerSintonia';

export interface ScelteSintonia { stati: Etichetta[]; zone: Etichetta[] }
export interface OsservazioneSintonia extends ScelteSintonia { revisione?: string }
export interface SintoniaSalvata {
  data: string; selezioni: ScelteSintonia; impronta: string; risposta: RispostaSintonia;
}
export interface EsitoSintonia { salvata: SintoniaSalvata | null; errore?: 'limite' | 'servizio' }
export const SCHEMA_SINTONIA = `CREATE TABLE IF NOT EXISTS sintonia (
  data TEXT PRIMARY KEY, selezioni TEXT NOT NULL, impronta TEXT NOT NULL,
  risposta TEXT NOT NULL, timestamp INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sintonia_risposte (
  data TEXT NOT NULL, impronta TEXT NOT NULL, selezioni TEXT NOT NULL,
  risposta TEXT NOT NULL, timestamp INTEGER NOT NULL, PRIMARY KEY (data, impronta)
);`;

async function apri() {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_SINTONIA + SCHEMA_CHECK_IN);
  return db;
}
const AMBITI: AmbitoSintonia[] = ['corpo', 'mente', 'spirituale'];
const oggetto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const etichette = (x: unknown) => Array.isArray(x) && x.every(e => oggetto(e) && typeof e.id === 'string' && typeof e.nome === 'string');
const selezioniValide = (x: unknown): x is ScelteSintonia => oggetto(x) && etichette(x.stati) && etichette(x.zone);
// Forma della risposta salvata: ogni slot è null o un testo con i suoi ID. L'ammissibilità si controlla a parte.
function rispostaValida(x: unknown): x is RispostaSintonia {
  return oggetto(x) && x.versione === 2 && x.tipo === 'sintonia' && typeof x.confermaId === 'string' && oggetto(x.proposte)
    && AMBITI.every(a => {
      const slot = (x.proposte as Record<string, unknown>)[a];
      return slot === null || (oggetto(slot) && typeof slot.testo === 'string' && Array.isArray(slot.praticaIds) && slot.praticaIds.every(id => typeof id === 'string'));
    });
}
const leggibile = (testo: string): unknown => { try { return JSON.parse(testo); } catch { return undefined; } };
export async function leggiOsservazioneSintonia(data: string): Promise<OsservazioneSintonia | null> {
  const db = await apri();
  const riga = await db.getFirstAsync<{ valori: string }>(
    "SELECT valori FROM check_in WHERE tipo = 'sintonia_osservata' AND giorno_lunare_data = ?", [data]
  );
  const scelte = riga ? leggibile(riga.valori) : undefined;
  if (selezioniValide(scelte)) return scelte;
  // Prima di questa versione le scelte esistevano soltanto accanto al consiglio.
  return (await leggiSintonia(data))?.selezioni ?? null;
}
// Le righe possono arrivare da un backup o essere corrotte: una riga non valida è come assente, senza log.
export async function leggiSintonia(data: string): Promise<SintoniaSalvata | null> {
  const r = await (await apri()).getFirstAsync<{ selezioni: string; impronta: string; risposta: string }>(
    'SELECT selezioni, impronta, risposta FROM sintonia WHERE data = ?', [data]
  );
  if (!r) return null;
  const selezioni = leggibile(r.selezioni);
  const risposta = leggibile(r.risposta);
  return selezioniValide(selezioni) && rispostaValida(risposta) ? { data, selezioni, impronta: r.impronta, risposta } : null;
}
export function canonizzaScelte(scelte: ScelteSintonia, voci: VoceKb[]): ScelteSintonia {
  const approvate = etichetteApprovate(voci);
  const per = (tipo: keyof ScelteSintonia) => approvate[tipo].filter(e => scelte[tipo].some(s => s.id === e.id)).sort((a, b) => a.id.localeCompare(b.id));
  return { stati: per('stati'), zone: per('zone') };
}
export function stessaSintonia(a: ScelteSintonia, b: ScelteSintonia): boolean {
  const ids = (s: ScelteSintonia) => JSON.stringify([s.stati.map(e => e.id).sort(), s.zone.map(e => e.id).sort()]);
  return ids(a) === ids(b);
}
// L'identità della conferma è il giorno con le scelte, la versione KB e i dati di sicurezza:
// fascia oraria, sessioni e punteggi cambiano durante il giorno e servono solo a ricontrollare gli slot.
function prepara(dati: DatiDelGiorno, scelte: ScelteSintonia, voci: VoceKb[]) {
  const selezioni = canonizzaScelte(scelte, voci);
  const data = chiaveGiorno(dati.adesso);
  const impronta = bytesToHex(sha256(utf8ToBytes(JSON.stringify({ versioneKb: KNOWLEDGE.versione, data,
    sicurezza: { faseCiclo: dati.faseCiclo, cercandoAttivamente: dati.cercandoAttivamente, tradizioni: [...dati.tradizioniAttive].sort() },
    selezioni: [selezioni.stati.map(e => e.id), selezioni.zone.map(e => e.id)] }))));
  const richiesta: RichiestaSintonia = { versione: 2, tipo: 'sintonia', confermaId: impronta,
    contesto: { oggi: oggiDellaRichiesta(dati), periodo: periodoDellaRichiesta(dati) },
    selezioni, candidati: candidatePerSintonia(voci, dati, selezioni) };
  return { richiesta, impronta, selezioni, data, ammesse: ammessePerSintonia(voci, dati) };
}
const slotAmmesso = (slot: RispostaSintonia['proposte'][AmbitoSintonia], ammesse: Set<string>) =>
  !!slot && slot.testo.trim() !== '' && slot.praticaIds.length === 1 && ammesse.has(slot.praticaIds[0]);
let scritture: Promise<unknown> = Promise.resolve();
function salva(s: SintoniaSalvata, generazione: number): Promise<boolean> {
  const turno = scritture.then(async () => {
    const db = await apri();
    let scritta = false;
    await db.withTransactionAsync(async () => {
      // La guardia deve stare nella coda: una apertura DB lenta non può far
      // arrivare una scrittura vecchia dopo quella della conferma più recente.
      if (generazione !== generazioneDati || ultima.get(s.data) !== s.impronta) return;
      scritta = true;
      await db.runAsync('INSERT OR REPLACE INTO sintonia VALUES (?, ?, ?, ?, ?)',
        [s.data, JSON.stringify(s.selezioni), s.impronta, JSON.stringify(s.risposta), Date.now()]);
      await db.runAsync('INSERT OR REPLACE INTO sintonia_risposte VALUES (?, ?, ?, ?, ?)',
        [s.data, s.impronta, JSON.stringify(s.selezioni), JSON.stringify(s.risposta), Date.now()]);
    });
    return scritta;
  });
  // Una scrittura fallita non blocca le conferme successive.
  scritture = turno.catch(() => {});
  return turno;
}
// La cache vale solo per la stessa conferma e se ogni slot è ancora ammesso dai filtri correnti.
// Una riga non valida, anche se ripristinata da un backup, è come assente, senza log.
function rispostaInCache(testo: string, p: ReturnType<typeof prepara>): RispostaSintonia | null {
  const r = leggibile(testo);
  if (!rispostaValida(r) || r.confermaId !== p.impronta) return null;
  return AMBITI.every(a => r.proposte[a] === null || slotAmmesso(r.proposte[a], p.ammesse[a])) ? r : null;
}
const inCorso = new Map<string, Promise<EsitoSintonia>>();
const ultima = new Map<string, string>();
// Una risposta già pagata resta disponibile al retry se fallisce soltanto SQLite.
const daSalvare = new Map<string, string>();
let generazioneDati = 0;
// Il ripristino di un backup sostituisce i dati: le conferme partite prima non vi scrivono sopra.
export function dimenticaConfermeInCorso(): void {
  generazioneDati += 1;
  ultima.clear();
  inCorso.clear();
  daSalvare.clear();
}
export async function confermaSintoniaConDati(dati: DatiDelGiorno, scelte: ScelteSintonia, voci: VoceKb[]): Promise<EsitoSintonia> {
  const generazione = generazioneDati;
  const p = prepara(dati, scelte, voci);
  const precedente = ultima.get(p.data);
  ultima.set(p.data, p.impronta);
  const esistente = inCorso.get(p.impronta);
  if (esistente && precedente === p.impronta) return esistente;
  const osservazione = (async () => {
    const db = await apri();
    if (generazione === generazioneDati && ultima.get(p.data) === p.impronta) {
      await db.runAsync(
        `INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, 'sintonia_osservata', ?, ?)
         ON CONFLICT(tipo, giorno_lunare_data) DO UPDATE SET valori = excluded.valori`,
        [`sintonia-osservata-${p.data}`, p.data, JSON.stringify(p.selezioni)]
      );
    }
    return db;
  })();
  if (esistente) {
    try {
      await osservazione;
      return esistente;
    } catch {
      return { salvata: null, errore: 'servizio' };
    }
  }
  const promessa = (async (): Promise<EsitoSintonia> => {
    try {
      const db = await osservazione;
      if (generazione !== generazioneDati || ultima.get(p.data) !== p.impronta) return { salvata: null };
      const cache = await db.getFirstAsync<{ risposta: string }>('SELECT risposta FROM sintonia_risposte WHERE data = ? AND impronta = ?', [p.data, p.impronta]);
      if (generazione !== generazioneDati) return { salvata: null };
      const valida = rispostaInCache(daSalvare.get(p.impronta) ?? '', p)
        ?? (cache ? rispostaInCache(cache.risposta, p) : null);
      const esito = valida ? { risposta: valida } : await chiediSintonia(p.richiesta);
      if (generazione !== generazioneDati) return { salvata: null };
      if (!esito.risposta) return { salvata: null, errore: esito.errore ?? 'servizio' };
      const salvata: SintoniaSalvata = { data: p.data, impronta: p.impronta, selezioni: p.selezioni, risposta: esito.risposta };
      if (ultima.get(p.data) === p.impronta) daSalvare.set(p.impronta, JSON.stringify(esito.risposta));
      // Se un ripristino o una conferma più recente l'ha superata, la risposta non vale più.
      const scritta = await salva(salvata, generazione);
      if (generazione !== generazioneDati) return { salvata: null };
      daSalvare.delete(p.impronta);
      return scritta ? { salvata } : { salvata: null };
    } catch { return generazione === generazioneDati ? { salvata: null, errore: 'servizio' } : { salvata: null }; }
  })().finally(() => { if (inCorso.get(p.impronta) === promessa) inCorso.delete(p.impronta); });
  inCorso.set(p.impronta, promessa);
  return promessa;
}
export async function confermaSintonia(adesso: Date, scelte: ScelteSintonia): Promise<EsitoSintonia> {
  const generazione = generazioneDati;
  const dati = await datiDelGiorno(adesso);
  return generazione === generazioneDati ? confermaSintoniaConDati(dati, scelte, VOCI_KB) : { salvata: null };
}

export type SintoniaVisibile = SintoniaSalvata & { obsoleta: boolean };
export async function rileggiSintoniaConDati(dati: DatiDelGiorno, voci: VoceKb[]): Promise<SintoniaVisibile | null> {
  const s = await leggiSintonia(chiaveGiorno(dati.adesso));
  if (!s) return null;
  const p = prepara(dati, s.selezioni, voci);
  const proposte = { ...s.risposta.proposte };
  for (const ambito of AMBITI) if (!slotAmmesso(proposte[ambito], p.ammesse[ambito])) proposte[ambito] = null;
  return { ...s, selezioni: p.selezioni, risposta: { ...s.risposta, proposte }, obsoleta: s.impronta !== p.impronta };
}

export async function riapriSintonia(adesso: Date): Promise<SintoniaVisibile | null> {
  return rileggiSintoniaConDati(await datiDelGiorno(adesso), VOCI_KB);
}
