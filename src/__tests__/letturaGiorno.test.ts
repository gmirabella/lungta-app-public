import type { SQLiteDatabase } from 'expo-sqlite';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import kb from '../kb/kb.json';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';
let db: SQLiteDatabase;
function carica() {
  const fetch = globalThis.fetch;
  jest.resetModules();
  const SQLite = require('expo-sqlite');
  SQLite.openDatabaseAsync.mockResolvedValue(db);
  const modulo = require('../lib/letturaGiorno') as typeof import('../lib/letturaGiorno');
  // Mantiene il confine di rete finto mentre si ricarica il repository.
  globalThis.fetch = fetch;
  return modulo;
}
const data = new Date(2026, 10, 1, 8);
function rete() {
  globalThis.fetch = jest.fn().mockImplementation(async () => ({ ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', testo: 'La luna lascia spazio a un nuovo respiro.', fonteIds: ['luna'] }) }));
}
beforeEach(() => { db = sqliteInMemoria(); rete(); });

it('non tratta la cornice generale NgalSo come informazione del giorno e ripulisce la cache senza rete', async () => {
  const prima = await carica().letturaDiOggi(data);
  const richiesta = JSON.parse((globalThis.fetch as jest.Mock).mock.calls[0][1].body);
  expect(richiesta.fatti.find((f: { id: string }) => f.id === 'phugpa-giorno').significato).toBeUndefined();
  const cornice = 'Nella prospettiva NgalSo, l’astrologia tibetana non descrive un destino immutabile: ciò che accade dipende anche dalle nostre azioni. La pratica spirituale e la cura degli altri possono cambiare il modo in cui viviamo. La lettura del giorno conserva questa apertura al cambiamento, senza trasformarsi in un verdetto sulla persona.';
  await db.runAsync('UPDATE lettura_oggi SET lettura = ?', [JSON.stringify({ ...prima,
    testo: `${cornice} La Luna è calante.`, sintesi: `${cornice} La Luna è calante.` })]);
  rete();
  const riaperta = await carica().letturaDiOggi(data);
  expect(riaperta.testo).toBe('La Luna è calante.');
  expect(riaperta).toMatchObject({ sintesi: 'La Luna è calante.' });
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it('recupera la vecchia chiave della cache NgalSo senza una nuova generazione', async () => {
  const prima = await carica().letturaDiOggi(data);
  const richiesta = JSON.parse((globalThis.fetch as jest.Mock).mock.calls[0][1].body);
  const cornice = kb.voci.find(v => v.id === 'lettura-ngalso-cornice')!;
  const fonteCornice = cornice.fonte?.url;
  if (!fonteCornice) throw new Error('Fonte della cornice storica mancante');
  const fattiVecchi = richiesta.fatti.map((f: { id: string }) => f.id === 'phugpa-giorno'
    ? { ...f, significato: cornice.testo, fonteSignificato: fonteCornice } : f);
  const vecchiaImpronta = bytesToHex(sha256(utf8ToBytes(JSON.stringify(['lettura-interpretata-v3', richiesta.giornoLocale, richiesta.fuso, fattiVecchi]))));
  const vecchia = { ...prima, testo: `${cornice.testo}\n\nLa Luna è calante.\n\nUn secondo paragrafo.`, fonti: [...prima.fonti,
    { id: 'phugpa-giorno', testo: fattiVecchi.find((f: { id: string }) => f.id === 'phugpa-giorno').testo, url: fonteCornice }] };
  await db.runAsync('UPDATE lettura_oggi SET impronta = ?, lettura = ?', [vecchiaImpronta, JSON.stringify(vecchia)]);
  rete();
  const riaperta = await carica().letturaDiOggi(data);
  expect(riaperta.testo).toBe('La Luna è calante.\n\nUn secondo paragrafo.');
  expect(riaperta.locale).toBe(false);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it('conserva la sintesi insieme alla lettura e la ritrova dopo il riavvio senza rete', async () => {
  const sintesi = 'La Luna è calante. Questo è il riferimento astronomico della lettura.';
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({
    versione: 2, tipo: 'lettura_giorno', testo: 'La lettura completa della giornata.', sintesi, fonteIds: ['luna']
  }) });
  const prima = await carica().letturaDiOggi(data);
  expect(prima).toMatchObject({ sintesi, testo: 'La lettura completa della giornata.', locale: false });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  rete();
  expect(await carica().letturaDiOggi(data)).toEqual(prima);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it('usa la lettura locale spiegata se il servizio restituisce solo coefficienti tecnici', async () => {
  const modulo = carica();
  globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({
    versione: 2, tipo: 'lettura_giorno', testo: 'L’elongazione Luna-Sole è 277.8°.', fonteIds: ['luna']
  }) });
  const r = await modulo.letturaDiOggi(new Date(2026, 10, 2, 8));
  expect(r.locale).toBe(true);
  expect(r.testo).toMatch(/Hemanta.*primo inverno/);
  expect(r.testo).not.toMatch(/elongazione/);
  expect(await modulo.letturaDiOggi(new Date(2026, 10, 2, 20))).toEqual(r);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

it('anche offline racconta il significato del cielo e della stagione con priorità tibetana, senza dati tecnici grezzi', async () => {
  const modulo = carica();
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  const r = await modulo.letturaDiOggi(new Date(2026, 10, 2, 8));
  expect(r.locale).toBe(true);
  expect(r.testo).toMatch(/Luna.*calante/);
  expect(r.testo).toMatch(/tibetan|NgalSo/);
  expect(r.testo).toMatch(/Luna.*Leone/);
  expect(r.testo).toMatch(/creatività|espressione/);
  expect(r.testo).toMatch(/Hemanta.*primo inverno/);
  expect(r.testo).toMatch(/calore|nutrimento/);
  // Il giorno tibetano ordinale è pertinente; le misure angolari appartengono ai dettagli.
  expect(r.testo).not.toMatch(/elongazione|\d+([.,]\d+)?°(?!\s*(giorn|mese))|Nei calendari attivi|schema Rosenberg/);
  expect(r.fonti.some(f => f.url.includes('ngalso.'))).toBe(true);
  expect(r.fonti.some(f => f.url.includes('astro.com'))).toBe(true);
  expect(r.fonti.some(f => f.url.includes('ayurveda-akademie.org'))).toBe(true);
  expect(await modulo.letturaDiOggi(new Date(2026, 10, 2, 20))).toEqual(r);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
it('ripara una lettura ripristinata non valida senza rigenerazione automatica', async () => {
  await carica().letturaDiOggi(data);
  const invalide = [
    '{}', 'null', '{',
    JSON.stringify({ testo: 'Testo ripristinato', locale: false, fonti: null }),
    JSON.stringify({ testo: 'Testo ripristinato', locale: false, fonti: [null] }),
    JSON.stringify({ testo: 'Testo ripristinato', locale: false, fonti: [{ id: 'luna', testo: 'Luna', url: 'https://estranea.example/' }] })
  ];
  for (const invalida of invalide) {
    await db.runAsync('UPDATE lettura_oggi SET lettura = ?', [invalida]);
    rete();
    const riparata = await carica().letturaDiOggi(data);
    expect(riparata).toMatchObject({ locale: true, testo: expect.stringMatching(/Luna.*calante/) });
    expect(Array.isArray(riparata.fonti)).toBe(true);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    const riga = await db.getFirstAsync<{ lettura: string }>('SELECT lettura FROM lettura_oggi');
    expect(JSON.parse(riga!.lettura)).toEqual(riparata);
    expect(await carica().letturaDiOggi(data)).toEqual(riparata);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  }
});

it('genera solo con fatti astronomici e ritrova la lettura del giorno anche dopo il riavvio del modulo', async () => {
  const prima = await carica().letturaDiOggi(data);
  expect(prima.locale).toBe(false);
  expect(prima.testo).toBe('La luna lascia spazio a un nuovo respiro.');
  expect(prima.fonti).toEqual([{ id: 'luna', testo: expect.stringMatching(/Luna.*calante/i), url: 'https://github.com/cosinekitty/astronomy' }]);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  const payload = JSON.parse((globalThis.fetch as jest.Mock).mock.calls[0][1].body);
  expect(Object.keys(payload).sort()).toEqual(['fatti', 'fuso', 'giornoLocale', 'tipo', 'versione']);
  expect(payload.giornoLocale).toBe('2026-11-01');
  expect(payload.fatti).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'luna', testo: expect.any(String), fonte: 'https://github.com/cosinekitty/astronomy' })]));
  const riavviata = carica();
  rete();
  expect(await riavviata.letturaDiOggi(new Date(2026, 10, 1, 20))).toEqual(prima);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

it('prenota e persiste il ripiego prima della rete: un rimontaggio durante la richiesta non invia di nuovo', async () => {
  const primaApp = carica();
  let termina!: (r: unknown) => void;
  let partita!: () => void;
  const avvio = new Promise<void>(resolve => { partita = resolve; });
  globalThis.fetch = jest.fn().mockImplementation(() => { partita(); return new Promise(resolve => { termina = resolve; }); });
  const prima = primaApp.letturaDiOggi(data);
  await avvio;
  const riga = await db.getFirstAsync<{ lettura: string }>('SELECT lettura FROM lettura_oggi WHERE giorno_locale = ?', ['2026-11-01']);
  expect(riga).not.toBeNull();
  expect(JSON.parse(riga!.lettura).locale).toBe(true);
  const rimontata = carica();
  rete();
  const ripiego = await rimontata.letturaDiOggi(data);
  expect(ripiego.locale).toBe(true);
  expect(globalThis.fetch).not.toHaveBeenCalled();
  termina({ ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', testo: 'Una lettura.', fonteIds: ['luna'] }) });
  expect((await prima).locale).toBe(false);
});

it('mantiene il ripiego offline per tutto il giorno, poi consente un solo nuovo tentativo il giorno seguente', async () => {
  const modulo = carica();
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  const ripiego = await modulo.letturaDiOggi(data);
  expect(ripiego.locale).toBe(true);
  expect(ripiego.testo).toMatch(/Luna.*calante/);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  const riaperta = carica();
  rete();
  expect(await riaperta.letturaDiOggi(data)).toEqual(ripiego);
  expect(globalThis.fetch).not.toHaveBeenCalled();
  expect((await riaperta.letturaDiOggi(new Date(2026, 10, 2, 8))).locale).toBe(false);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});

it('due conferme simultanee dello stesso giorno producono un solo invio di rete', async () => {
  const modulo = carica();
  rete();
  const risultati = await Promise.all([modulo.letturaDiOggi(data), modulo.letturaDiOggi(data)]);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(risultati.every(r => r.testo.length > 0 && r.fonti.length > 0)).toBe(true);
});

describe('eventi dei calendari nella lettura', () => {
  const CAMPI = ['convenzione', 'fonte', 'fonteSignificato', 'id', 'significato', 'sistema', 'testo', 'titolo'];
  const inviati = (chiamata = 0) => JSON.parse((globalThis.fetch as jest.Mock).mock.calls[chiamata][1].body).fatti as Array<Record<string, string>>;
  const filtri = async (sistemi: string[]) => {
    const { salvaFiltriCalendario } = require('../lib/calendarioUnificato') as typeof import('../lib/calendarioUnificato');
    await salvaFiltriCalendario(sistemi as never);
  };

  it('il 1° novembre 2026 riceve Lhabab Düchen con sistema, convenzione e fonte, in un elenco chiuso di campi', async () => {
    await carica().letturaDiOggi(data);
    const fatti = inviati();
    const lhabab = fatti.find(f => f.titolo === 'Lhabab Düchen')!;
    expect(lhabab).toMatchObject({ sistema: 'tibetano_phugpa', fonte: 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf' });
    expect(lhabab.testo).toContain('Tibetano (Phugpa)');
    expect(lhabab.convenzione).toMatch(/Phugpa/);
    expect(lhabab.significato).toMatch(/Düchen/);
    expect(lhabab.fonteSignificato).toMatch(/^https:\/\//);
    for (const f of fatti) {
      expect(Object.keys(f).every(k => CAMPI.includes(k))).toBe(true);
      for (const v of Object.values(f)) expect(v.length).toBeLessThanOrEqual(600);
    }
    // Il calendario NgalSo da verificare non entra mai.
    expect(fatti.some(f => f.sistema === 'tibetano_ngalso')).toBe(false);
  });

  it('un sistema spento non entra nella lettura; cambiare i filtri rigenera una volta, tornare indietro riusa la lettura', async () => {
    // I filtri si salvano dopo carica(): il modulo del calendario condivide il database finto appena collegato.
    const modulo = carica();
    await filtri(['astronomia', 'occidentale']);
    const prima = await modulo.letturaDiOggi(data);
    expect(inviati().some(f => f.sistema === 'tibetano_phugpa')).toBe(false);
    const dopo = carica();
    await filtri(['astronomia', 'occidentale', 'tibetano_phugpa']);
    rete();
    await dopo.letturaDiOggi(data);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(inviati().some(f => f.titolo === 'Lhabab Düchen')).toBe(true);
    const ritorno = carica();
    await filtri(['astronomia', 'occidentale']);
    rete();
    expect(await ritorno.letturaDiOggi(data)).toEqual(prima);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('il cambio di luogo rigenera la lettura con il giorno e il fuso del nuovo luogo', async () => {
    await carica().letturaDiOggi(data);
    const { salvaLuogo } = require('../lib/luogo') as typeof import('../lib/luogo');
    await salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    const modulo = carica();
    rete();
    await modulo.letturaDiOggi(data);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const payload = JSON.parse((globalThis.fetch as jest.Mock).mock.calls[0][1].body);
    expect(payload.fuso).toBe('Asia/Hong_Kong');
    expect(payload.giornoLocale).toBe('2026-11-01');
  });

  it('usa il mezzogiorno del luogo per la Luna anche quando il dispositivo ha un altro fuso', async () => {
    const modulo = carica();
    const { salvaLuogo } = require('../lib/luogo') as typeof import('../lib/luogo');
    await salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    // USNO: luna piena il 3 gennaio 2026 alle 10:03 UTC. A mezzogiorno HK (04:00 UTC) è ancora crescente.
    await modulo.letturaDiOggi(new Date('2026-01-03T06:00:00Z'));
    const luna = inviati().find(f => f.id === 'luna')!;
    expect(luna.testo).toContain('crescente');
    expect(luna.convenzione).toContain('176.5°');
  });

  it('il nome del luogo salvato non lascia il dispositivo', async () => {
    const modulo = carica();
    const { salvaLuogo } = require('../lib/luogo') as typeof import('../lib/luogo');
    await salvaLuogo({ nome: 'Casa di Prova', latitudine: 45.46, longitudine: 9.19, fuso: 'Europe/Rome' });
    // 14 gennaio 2026: Makara saṅkrānti, la cui convenzione nomina il luogo.
    await modulo.letturaDiOggi(new Date(2026, 0, 14, 8));
    const corpo = (globalThis.fetch as jest.Mock).mock.calls[0][1].body as string;
    expect(corpo).toContain('saṅkrānti');
    expect(corpo).not.toContain('Casa di Prova');
  });

  it('senza rete compone in locale un testo con titolo e sistema degli eventi, senza imperativi', async () => {
    const modulo = carica();
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    const ripiego = await modulo.letturaDiOggi(data);
    expect(ripiego.locale).toBe(true);
    expect(ripiego.testo).toContain('Lhabab Düchen');
    expect(ripiego.testo).toContain('Tuṣita');
    expect(ripiego.testo).not.toMatch(/\b(puoi|prenditi|prova|fai|respira)\b/i);
    expect(ripiego.fonti.some(f => f.url === 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf')).toBe(true);
  });

  it('conserva la fonte del significato insieme al calcolo online, offline e nelle letture riaperte', async () => {
    const calcolo = 'https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf';
    const significato = 'https://v2.songtsen.org/chanteloube/EN/special_practice_days.php';
    for (const offline of [false, true]) {
      db = sqliteInMemoria();
      const modulo = carica();
      await filtri(['tibetano_phugpa']);
      globalThis.fetch = offline ? jest.fn().mockRejectedValue(new Error('offline')) : jest.fn().mockImplementation(async (_url, opzioni) => {
        const fatto = JSON.parse(opzioni.body).fatti.find((f: { titolo: string }) => f.titolo === 'Lhabab Düchen');
        return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', testo: 'Lhabab Düchen nel calendario Phugpa.', fonteIds: [fatto.id] }) };
      });
      const lettura = await modulo.letturaDiOggi(data);
      expect(lettura.fonti.map(f => f.url)).toEqual(expect.arrayContaining([calcolo, significato]));
      // Una vecchia cache valida può contenere solo la fonte del calcolo: si completa senza rigenerarla.
      const precedente = { ...lettura, fonti: lettura.fonti.filter(f => f.url !== significato) };
      await db.runAsync('UPDATE lettura_oggi SET lettura = ?', [JSON.stringify(precedente)]);
      rete();
      const riaperta = await carica().letturaDiOggi(data);
      expect(riaperta).toEqual(lettura);
      expect(globalThis.fetch).not.toHaveBeenCalled();
      const riga = await db.getFirstAsync<{ lettura: string }>('SELECT lettura FROM lettura_oggi');
      expect(JSON.parse(riga!.lettura)).toEqual(lettura);
    }
  });

  it('con tutti i sistemi spenti non chiama la rete e lo dice con sobrietà', async () => {
    const modulo = carica();
    await filtri([]);
    const lettura = await modulo.letturaDiOggi(data);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(lettura.locale).toBe(true);
    expect(lettura.fonti).toEqual([]);
    expect(lettura.testo).toMatch(/Nessun calendario attivo/);
  });

  it('distingue la lettura tibetana del giorno dai filtri spenti e dalla copertura mancante', async () => {
    const modulo = carica();
    const ordinaria = new Date(2026, 10, 2, 8);
    await filtri(['tibetano_phugpa']);
    const senzaEventi = await modulo.letturaDiOggi(ordinaria);
    expect(senzaEventi.testo).toMatch(/23° giorno del 9° mese/);
    expect(senzaEventi.testo).not.toMatch(/spenti|nessun calendario attivo/i);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    await filtri([]);
    expect((await modulo.letturaDiOggi(ordinaria)).testo).toMatch(/Nessun calendario attivo/);
    await filtri(['tibetano_phugpa']);
    const fuoriCopertura = await modulo.letturaDiOggi(new Date(2048, 0, 1, 8));
    expect(fuoriCopertura.testo).toMatch(/copertura/i);
    expect(fuoriCopertura.testo).not.toMatch(/spenti/i);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });
});

it('due mount nello stesso processo attendono la stessa lettura in corso invece del ripiego prenotato', async () => {
  const modulo = carica();
  rete();
  const [prima, seconda] = await Promise.all([modulo.letturaDiOggi(data), modulo.letturaDiOggi(data)]);
  expect(prima.locale).toBe(false);
  expect(seconda).toEqual(prima);
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
