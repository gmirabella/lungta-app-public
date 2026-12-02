import * as SQLite from 'expo-sqlite';
import kb from '../kb/kb.json';
import { sintesiLetturaValida, testoLetturaNarrativo } from '../../shared/testoLettura';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { calcolaTithi } from './astronomia';
import { fattiAstrologici, significatoVerificato } from './letturaDelCielo';
import { dataNelFuso, eventiCalendario, leggiFiltriCalendario, SISTEMI_CALENDARIO, type EventoCalendario } from './calendarioUnificato';
import { luogoCorrente } from './luogo';
import { COPERTURA_PHUGPA } from './tibetano';
import { chiediLetturaGiorno, type FattoLettura, type RichiestaLetturaGiorno } from './workerSintonia';

export interface LetturaGiorno {
  testo: string;
  sintesi?: string;
  fonti: Array<{ id: string; testo: string; url: string }>;
  locale: boolean;
}
// Una lettura per giorno, fuso e impronta dei fatti pubblici: cambiare luogo o filtri cambia l'impronta,
// tornare a un insieme già letto riusa la lettura salvata. La tabella precedente `lettura_giorno`, senza impronta,
// era solo una cache e non viene più letta.
export const SCHEMA_LETTURA = `
  CREATE TABLE IF NOT EXISTS lettura_oggi (
    giorno_locale TEXT NOT NULL,
    fuso TEXT NOT NULL,
    impronta TEXT NOT NULL,
    lettura TEXT NOT NULL,
    PRIMARY KEY (giorno_locale, fuso, impronta)
  );
`;
let connessione: Promise<SQLite.SQLiteDatabase> | undefined;
async function db(): Promise<SQLite.SQLiteDatabase> {
  connessione ??= (async () => {
    const aperta = await SQLite.openDatabaseAsync('lungta.db');
    await aperta.execAsync(SCHEMA_LETTURA);
    return aperta;
  })();
  return connessione;
}
const FONTE_ASTRONOMIA = 'https://github.com/cosinekitty/astronomy';

// Limite dei campi testuali del contratto (lo stesso del Worker).
export const LUNGHEZZA_MASSIMA_CAMPO = 600, MASSIMO_FATTI = 40;
const limita = (s: string) => s.length <= LUNGHEZZA_MASSIMA_CAMPO ? s : `${s.slice(0, LUNGHEZZA_MASSIMA_CAMPO - 1)}…`;
const https = (url: string | undefined): url is string => !!url && url.startsWith('https://');

// Solo dati pubblici: il titolo, il sistema, la convenzione, il significato e le fonti di ciascun evento.
// Il nome del luogo scelto resta sul dispositivo; il fuso viaggia già nella richiesta.
function fattoDaEvento(e: EventoCalendario, nomeLuogo: string): FattoLettura | null {
  if (!https(e.fonte.url)) return null;
  const sistema = SISTEMI_CALENDARIO.find(s => s.id === e.sistema)!.nome;
  const pubblico = (t: string) => limita(nomeLuogo ? t.split(` a ${nomeLuogo}`).join(' nel luogo scelto').split(nomeLuogo).join('il luogo scelto') : t);
  const letturaStagionale = e.id.startsWith('ayurveda:rosenberg:') ? significatoVerificato('rtu-rosenberg', e.id.split(':')[2]) : undefined;
  return {
    id: e.id, sistema: e.sistema, titolo: pubblico(e.nome), testo: pubblico(`${e.nome} (${sistema})`),
    convenzione: pubblico(e.convenzione), significato: pubblico(letturaStagionale ?? e.descrizione), fonte: e.fonte.url,
    ...(https(e.fonteSignificato?.url) ? { fonteSignificato: e.fonteSignificato.url } : {})
  };
}

function mezzogiornoNelFuso(giorno: string, fuso: string): Date {
  const desiderato = Date.parse(`${giorno}T12:00:00Z`);
  const formato = new Intl.DateTimeFormat('en', {
    timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  });
  let istante = desiderato;
  for (let i = 0; i < 3; i++) {
    const parti = formato.formatToParts(new Date(istante));
    const numero = (tipo: string) => Number(parti.find(p => p.type === tipo)!.value);
    const locale = Date.UTC(numero('year'), numero('month') - 1, numero('day'), numero('hour'), numero('minute'), numero('second'));
    const scarto = desiderato - locale;
    if (scarto === 0) break;
    istante += scarto;
  }
  return new Date(istante);
}

async function fattiDelGiorno(adesso: Date): Promise<{ richiesta: RichiestaLetturaGiorno; assenza: string }> {
  const [luogo, sistemi] = await Promise.all([luogoCorrente(), leggiFiltriCalendario()]);
  const giornoLocale = dataNelFuso(adesso, luogo.fuso);
  const [anno, mese, giorno] = giornoLocale.split('-').map(Number);
  const fatti: FattoLettura[] = [];
  const riferimento = mezzogiornoNelFuso(giornoLocale, luogo.fuso);
  if (sistemi.includes('astronomia')) {
    const luna = calcolaTithi(riferimento);
    fatti.push({ id: 'luna', testo: `La Luna è ${luna.fase}.`, fonte: FONTE_ASTRONOMIA,
      convenzione: `Fase calcolata al mezzogiorno del luogo, elongazione Luna-Sole ${luna.elongazione.toFixed(1)}°.` });
  }
  fatti.push(...fattiAstrologici(riferimento, giornoLocale, sistemi));
  const periodo = { da: new Date(anno, mese - 1, giorno), a: new Date(anno, mese - 1, giorno + 1) };
  for (const evento of eventiCalendario(periodo, undefined, luogo.fuso, luogo)) {
    if (!sistemi.includes(evento.sistema)) continue;
    const fatto = fattoDaEvento(evento, luogo.nome);
    if (fatto) fatti.push(fatto);
  }
  const coperturaParziale = SISTEMI_CALENDARIO.filter(s => sistemi.includes(s.id) && (
    s.id === 'tibetano_ngalso' || s.id === 'ricorrenze_indiane'
    || (s.id === 'tibetano_phugpa' && (giornoLocale < COPERTURA_PHUGPA.da || giornoLocale >= COPERTURA_PHUGPA.a))
  ));
  const assenza = sistemi.length === 0
    ? 'Nessun calendario attivo per la lettura di oggi: i filtri del calendario sono tutti spenti.'
    : coperturaParziale.length > 0
      ? `Non ci sono eventi disponibili per oggi nei calendari attivi. La copertura è parziale o assente per: ${coperturaParziale.map(s => s.nome).join(', ')}; questo non equivale all’assenza di ricorrenze.`
      : 'Non ci sono eventi disponibili per oggi nei calendari attivi.';
  return { richiesta: { versione: 2, tipo: 'lettura_giorno', giornoLocale, fuso: luogo.fuso, fatti: fatti.slice(0, MASSIMO_FATTI) }, assenza };
}

const improntaDi = (r: RichiestaLetturaGiorno, assenza: string) => bytesToHex(sha256(utf8ToBytes(JSON.stringify(['lettura-interpretata-v3', r.giornoLocale, r.fuso, r.fatti, ...(r.fatti.length === 0 ? [assenza] : [])]))));
const fontiDi = (fatti: FattoLettura[]) => fatti.flatMap(({ id, testo, fonte, fonteSignificato }) =>
  [...new Set([fonte, ...(https(fonteSignificato) ? [fonteSignificato] : [])])].map(url => ({ id, testo, url }))
);

// Anche senza rete il testo spiega i fatti: i dettagli del metodo restano nelle fonti.
function ripiegoLocale(r: RichiestaLetturaGiorno, assenza: string): LetturaGiorno {
  if (r.fatti.length === 0) return { testo: assenza, fonti: [], locale: true };
  const parti: string[] = [];
  const usati: FattoLettura[] = [];
  const aggiungi = (f: FattoLettura | undefined, testo?: string) => {
    if (!f) return;
    const frase = testo ?? f.significato ?? f.testo;
    if (!frase.trim()) return;
    parti.push(frase.trim()); usati.push(f);
  };
  aggiungi(r.fatti.find(f => f.id === 'luna'));
  const tibetano = r.fatti.find(f => f.id === 'phugpa-giorno');
  aggiungi(tibetano, tibetano?.testo);
  aggiungi(r.fatti.find(f => f.id === 'ngalso-settimana'));
  const ricorrenza = r.fatti.find(f => f.id.startsWith('tibetano_phugpa:'));
  aggiungi(ricorrenza, ricorrenza ? `${ricorrenza.titolo}. ${ricorrenza.significato ?? ''}` : undefined);
  const occidentale = r.fatti.find(f => f.id === 'luna-occidentale' && f.significato);
  aggiungi(occidentale, occidentale ? `${occidentale.testo} ${occidentale.significato}` : undefined);
  const vedico = r.fatti.find(f => f.id === 'luna-vedica' && f.significato);
  aggiungi(vedico, vedico ? `${vedico.testo} ${vedico.significato}` : undefined);
  aggiungi(r.fatti.find(f => f.sistema === 'ayurveda'));
  // Un evento pertinente di un altro sistema resta spiegato, anche con gli altri filtri spenti.
  const altro = r.fatti.find(f => f.sistema && !usati.includes(f) && !['phugpa-giorno', 'ngalso-settimana', 'luna-vedica'].includes(f.id) && !f.id.endsWith('-occidentale') && !['ayurveda', 'tibetano_phugpa'].includes(f.sistema));
  if (altro) {
    const umano = altro.significato?.split(/(?<=[.!?])\s+/).filter(frase => !/°|longitudine|geocentric|eclittic/.test(frase)).join(' ');
    aggiungi(altro, `${altro.titolo ?? altro.testo}. ${umano ?? ''}`);
  }
  if (parti.length === 0) aggiungi(r.fatti[0], r.fatti[0].titolo ?? r.fatti[0].testo);
  return { testo: parti.join(' '), fonti: fontiDi(usati), locale: true };
}

const corniceStorica = kb.voci.find(v => v.id === 'lettura-ngalso-cornice');
const frasiCornice = (corniceStorica?.testo ?? '').split(/(?<=[.!?])\s+/).filter(Boolean);
function senzaCornice(testo: string): string {
  return frasiCornice.reduce((pulito, frase) => pulito.split(frase).join(''), testo).replace(/ {2,}/g, ' ').trim();
}
function letturaSalvata(valore: string, richiesta: RichiestaLetturaGiorno, ripiego: LetturaGiorno): LetturaGiorno | null {
  try {
    const letta: unknown = JSON.parse(valore);
    if (!letta || typeof letta !== 'object') return null;
    const { testo, sintesi, locale, fonti } = letta as Partial<LetturaGiorno>;
    if (!testoLetturaNarrativo(testo) || typeof locale !== 'boolean' || !Array.isArray(fonti)) return null;
    if (locale) return JSON.stringify(letta) === JSON.stringify(ripiego) ? ripiego : null;
    const ammesse = fontiDi(richiesta.fatti);
    const pertinenti = fonti.filter(f => !(f?.id === 'phugpa-giorno' && f.url === corniceStorica?.fonte?.url));
    if (fonti.length === 0 || !pertinenti.every(f => f && ammesse.some(a => a.id === f.id && a.testo === f.testo && a.url === f.url))) return null;
    if (pertinenti.length === 0) return ripiego;
    const testoPulito = senzaCornice(testo);
    const sintesiPulita = typeof sintesi === 'string' ? senzaCornice(sintesi) : undefined;
    if (!testoPulito) return ripiego;
    return { testo: testoPulito, locale, fonti: ammesse.filter(f => pertinenti.some(s => s.id === f.id)),
      ...(sintesiLetturaValida(sintesiPulita) ? { sintesi: sintesiPulita } : {}) };
  } catch { return null; }
}

const inCorso = new Map<string, Promise<LetturaGiorno>>();
export async function letturaDiOggi(adesso: Date = new Date()): Promise<LetturaGiorno> {
  const { richiesta, assenza } = await fattiDelGiorno(adesso);
  const impronta = improntaDi(richiesta, assenza);
  const chiave = JSON.stringify([richiesta.giornoLocale, richiesta.fuso, impronta]);
  const esistente = inCorso.get(chiave);
  if (esistente) return esistente;
  const operazione = caricaOGenera(richiesta, impronta, assenza);
  inCorso.set(chiave, operazione);
  try { return await operazione; }
  finally { if (inCorso.get(chiave) === operazione) inCorso.delete(chiave); }
}
async function caricaOGenera(richiesta: RichiestaLetturaGiorno, impronta: string, assenza: string): Promise<LetturaGiorno> {
  const aperta = await db();
  const chiave = [richiesta.giornoLocale, richiesta.fuso, impronta];
  const leggi = () => aperta.getFirstAsync<{ lettura: string }>('SELECT lettura FROM lettura_oggi WHERE giorno_locale = ? AND fuso = ? AND impronta = ?', chiave);
  const ripiego = ripiegoLocale(richiesta, assenza);
  const salva = (lettura: LetturaGiorno) => aperta.runAsync('UPDATE lettura_oggi SET lettura = ? WHERE giorno_locale = ? AND fuso = ? AND impronta = ?', [JSON.stringify(lettura), ...chiave]);
  const recupera = async (riga: { lettura: string }): Promise<LetturaGiorno> => {
    const valida = letturaSalvata(riga.lettura, richiesta, ripiego);
    if (valida) {
      if (JSON.stringify(valida) !== riga.lettura) await salva(valida);
      return valida;
    }
    await salva(ripiego);
    return ripiego;
  };
  const salvata = await leggi();
  if (salvata) return recupera(salvata);
  if (corniceStorica?.testo && richiesta.fatti.some(f => f.id === 'phugpa-giorno')) {
    const precedente = { ...richiesta, fatti: richiesta.fatti.map(f => f.id === 'phugpa-giorno'
      ? { ...f, significato: corniceStorica.testo, fonteSignificato: corniceStorica.fonte.url } : f) };
    const storica = await aperta.getFirstAsync<{ lettura: string }>('SELECT lettura FROM lettura_oggi WHERE giorno_locale = ? AND fuso = ? AND impronta = ?',
      [richiesta.giornoLocale, richiesta.fuso, improntaDi(precedente, assenza)]);
    if (storica) {
      await aperta.runAsync('INSERT OR IGNORE INTO lettura_oggi (giorno_locale, fuso, impronta, lettura) VALUES (?, ?, ?, ?)', [...chiave, storica.lettura]);
      return recupera((await leggi()) ?? storica);
    }
  }
  // La riga è anche una prenotazione persistente: se l'app si chiude o il fetch fallisce,
  // resta il ripiego e nessun rimontaggio ritenta la generazione per lo stesso giorno, fuso e insieme di fatti.
  const inserita = await aperta.runAsync('INSERT OR IGNORE INTO lettura_oggi (giorno_locale, fuso, impronta, lettura) VALUES (?, ?, ?, ?)', [...chiave, JSON.stringify(ripiego)]);
  if (Number(inserita.changes) === 0) {
    const concorrente = await leggi();
    return concorrente ? recupera(concorrente) : ripiego;
  }
  if (richiesta.fatti.length === 0) return ripiego;
  const risposta = await chiediLetturaGiorno(richiesta);
  if (!risposta) return ripiego;
  const lettura: LetturaGiorno = { testo: risposta.testo, fonti: fontiDi(richiesta.fatti.filter(f => risposta.fonteIds.includes(f.id))), locale: false,
    ...(risposta.sintesi !== undefined ? { sintesi: risposta.sintesi } : {}) };
  await salva(lettura);
  return lettura;
}
