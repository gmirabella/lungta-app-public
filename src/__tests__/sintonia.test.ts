import * as SQLite from 'expo-sqlite';
import { svuota } from '../test/sqliteFinto';
import { confermaSintoniaConDati, leggiOsservazioneSintonia, leggiSintonia, rileggiSintoniaConDati, SCHEMA_SINTONIA } from '../lib/sintonia';
import type { DatiDelGiorno, VoceKb } from '../lib/consiglio';
import { esportaDati, ripristinaDati } from '../lib/backup/dati';
import { avvia, ferma } from '../lib/timer';
import { salvaSessione } from '../lib/sessioni';

it('conserva prima e dopo nel backup e aggiorna le emozioni locali senza cambiare zone o chiamare AI', async () => {
  const registra = (require('../lib/sessioni') as { registraEmozioniFinali?: (id: string, stati: { id: string; nome: string }[], adesso: Date) => Promise<void> }).registraEmozioniFinali;
  expect(registra).toEqual(expect.any(Function));
  if (!registra) return;
  globalThis.fetch = jest.fn();
  const adesso = new Date('2026-11-05T10:00:00Z');
  const prima = [{ id: 'stato-ansia', nome: 'Ansia' }];
  const dopo = [{ id: 'stato-serenita', nome: 'Serenità' }];
  const zone = [{ id: 'zona-testa', nome: 'Testa' }];
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(require('../lib/checkIn').SCHEMA_CHECK_IN);
  await db.runAsync('INSERT INTO check_in (id, tipo, giorno_lunare_data, valori) VALUES (?, ?, ?, ?)', ['osservata', 'sintonia_osservata', '2026-11-05', JSON.stringify({ stati: prima, zone })]);
  const id = await salvaSessione(ferma(avvia(600, adesso.getTime() - 120000), adesso.getTime()), { tipo: 'meditazione', emozioniPrima: prima });
  expect(id).not.toBeNull();
  if (!id) return;
  await registra(id, dopo, adesso);
  const backup = await esportaDati();
  const sessione = backup.tabelle.sessione.find(riga => riga.id === id);
  expect(sessione).toMatchObject({ emozioni_prima: JSON.stringify(prima), emozioni_dopo: JSON.stringify(dopo) });
  expect(await leggiOsservazioneSintonia('2026-11-05')).toMatchObject({ stati: dopo, zone });
  await ripristinaDati(backup);
  expect((await esportaDati()).tabelle.sessione.find(riga => riga.id === id)).toEqual(sessione);
  expect(globalThis.fetch).not.toHaveBeenCalled();
});

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
beforeEach(svuota);

const dati: DatiDelGiorno = {
  adesso: new Date('2026-11-01T09:00:00'), luna: { fase: 'calante', giornoLunare: 21 },
  giornoSpeciale: null, navaratri: false, puntoSolare: null, faseCiclo: null, qualitaCiclo: null,
  tradizioniAttive: ['yoga'], cercandoAttivamente: false, sessioni: [], allenamenti: {}, allenamentiRecenti: 0, semina: null, squilibri: []
};
const stati = [{ id: 'stato-a', nome: 'Stato A' }, { id: 'stato-b', nome: 'Stato B' }];
const voci = [
  ...stati.map(s => ({ ...s, tipo_voce: 'etichetta_stato', stato: 'verificato' })),
  { id: 'prova', nome: 'Pratica di prova', tipo_voce: 'pratica', tradizione: 'yoga', tipo: 'meditazione', stato: 'verificato',
    ambitiConsiglio: ['mente'], focus: ['mente'], daEvitareIn: [], richiedeTrasmissione: false, richiedeIniziazione: false,
    irata: false, fonte: { testo: 'Fonte di prova' } }
] as VoceKb[];

it('salva le sensazioni e le zone anche quando il consiglio non arriva', async () => {
  globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'));
  const zona = { id: 'zona-testa', nome: 'Testa' };
  const selezioni = { stati: [stati[0]], zone: [zona] };
  const esito = await confermaSintoniaConDati(dati, selezioni, [
    ...voci, { ...zona, tipo_voce: 'etichetta_zona', tradizione: 'personale', tipo: '', stato: 'verificato' }
  ]);
  expect(esito.salvata).toBeNull();
  expect(await leggiOsservazioneSintonia('2026-11-01')).toEqual(selezioni);
  expect(await leggiOsservazioneSintonia('2026-11-02')).toBeNull();
  expect(await leggiSintonia('2026-11-01')).toBeNull();
});

it('una conferma salva le selezioni e riusa il consiglio con gli stessi ID in altro ordine senza una nuova richiesta', async () => {
  const rete = jest.fn(async (_url, init) => {
    const r = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId,
      proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } }) };
  });
  globalThis.fetch = rete as unknown as typeof fetch;
  const prima = await confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
  expect(prima.salvata?.risposta.proposte.mente?.praticaIds).toEqual(['prova']);
  const seconda = await confermaSintoniaConDati(dati, { stati: [...stati].reverse(), zone: [] }, voci);
  expect(seconda.salvata).toEqual(prima.salvata);
  expect(rete).toHaveBeenCalledTimes(1);
  expect((await leggiSintonia('2026-11-01'))?.selezioni.stati).toEqual(stati);
});

it('ritrova la sintonia confermata nel giorno locale, anche senza selezioni', async () => {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_SINTONIA);
  const selezioni = { stati: [], zone: [] };
  const risposta = { versione: 2, tipo: 'sintonia', confermaId: 'prova', proposte: { corpo: null, mente: null, spirituale: null } };
  await db.runAsync('INSERT INTO sintonia VALUES (?, ?, ?, ?, ?)', ['2026-11-01', JSON.stringify(selezioni), 'contesto-prova', JSON.stringify(risposta), 1]);
  expect(await leggiSintonia('2026-11-01')).toEqual({ data: '2026-11-01', selezioni, impronta: 'contesto-prova', risposta });
  expect(await leggiSintonia('2026-11-02')).toBeNull();
});

it('al ritorno nasconde testo e azioni della proposta non più ammessa senza generare AI', async () => {
  const db = await SQLite.openDatabaseAsync('lungta.db');
  await db.execAsync(SCHEMA_SINTONIA);
  const risposta = { versione: 2, tipo: 'sintonia', confermaId: 'prova',
    proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } };
  await db.runAsync('INSERT INTO sintonia VALUES (?, ?, ?, ?, ?)', ['2026-11-01', JSON.stringify({ stati: [], zone: [] }), 'vecchio-contesto', JSON.stringify(risposta), 1]);
  globalThis.fetch = jest.fn();
  const r = await rileggiSintoniaConDati(dati, voci.map(v => v.id === 'prova' ? { ...v, richiedeIniziazione: true } : v));
  expect(r?.risposta.proposte.mente).toBeNull();
  expect(r?.obsoleta).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
});

it('una scrittura vecchia sospesa non sostituisce la conferma più recente', async () => {
  const reale = SQLite.openDatabaseAsync;
  let entra!: () => void;
  const entrata = new Promise<void>(r => { entra = r; });
  let sblocca!: () => void;
  const pausa = new Promise<void>(r => { sblocca = r; });
  let rispostaB!: () => void;
  const prontaB = new Promise<void>(r => { rispostaB = r; });
  let aperture = 0;
  const apertura = jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementation(async (...argomenti) => {
    if (++aperture === 2) { entra(); await pausa; }
    return reale(...argomenti);
  });
  globalThis.fetch = jest.fn(async (_url, init) => {
    const r = JSON.parse(init!.body as string);
    if (r.selezioni.stati[0].id === stati[1].id) rispostaB();
    return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId,
      proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } }) };
  }) as unknown as typeof fetch;
  try {
    const prima = confermaSintoniaConDati(dati, { stati: [stati[0]], zone: [] }, voci);
    await entrata;
    const seconda = confermaSintoniaConDati(dati, { stati: [stati[1]], zone: [] }, voci);
    await prontaB;
    // Il turno successivo lascia completare tutte le operazioni SQLite non sospese.
    await new Promise(r => setTimeout(r, 0));
    sblocca();
    await Promise.all([prima, seconda]);
    expect((await leggiSintonia('2026-11-01'))?.selezioni.stati).toEqual([stati[1]]);
  } finally { sblocca(); apertura.mockRestore(); }
});

describe('confini della conferma', () => {
  const corpo = (confermaId: string) => ({ versione: 2, tipo: 'sintonia', confermaId,
    proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } });
  function reteSospesa() {
    const attese: Array<() => void> = [];
    const rete = jest.fn((_url: unknown, init: { body: string }) => new Promise(ok => {
      const r = JSON.parse(init.body);
      attese.push(() => ok({ ok: true, status: 200, json: async () => corpo(r.confermaId) }));
    }));
    globalThis.fetch = rete as unknown as typeof fetch;
    const arrivata = async (n: number) => { while (attese.length < n) await new Promise(r => setTimeout(r, 0)); };
    return { rete, arrivata, rispondi: (i: number) => attese[i]() };
  }

  it('un doppio tocco con le stesse scelte produce una sola richiesta e lo stesso esito', async () => {
    const { rete, arrivata, rispondi } = reteSospesa();
    const prima = confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
    const seconda = confermaSintoniaConDati(dati, { stati: [...stati].reverse(), zone: [] }, voci);
    await arrivata(1);
    rispondi(0);
    const [a, b] = await Promise.all([prima, seconda]);
    expect(a.salvata?.risposta.proposte.mente?.praticaIds).toEqual(['prova']);
    expect(b).toEqual(a);
    expect(rete).toHaveBeenCalledTimes(1);
  });

  // Un cambio di fuso, per la chiave locale, equivale a un cambio di giorno: in Jest process.env è isolato
  // e TZ non si può cambiare a runtime, quindi il nuovo contesto arriva come nuovo giorno locale.
  it('una conferma resta del giorno locale in cui è partita anche se la risposta arriva in una nuova giornata', async () => {
    const { arrivata, rispondi } = reteSospesa();
    const conferma = confermaSintoniaConDati({ ...dati, adesso: new Date('2026-11-01T23:59:00') }, { stati, zone: [] }, voci);
    await arrivata(1);
    const domani = { ...dati, adesso: new Date('2026-11-02T00:01:00') };
    expect(await rileggiSintoniaConDati(domani, voci)).toBeNull();
    rispondi(0);
    expect((await conferma).salvata?.data).toBe('2026-11-01');
    expect((await leggiSintonia('2026-11-01'))?.selezioni.stati).toEqual(stati);
    expect(await rileggiSintoniaConDati(domani, voci)).toBeNull();
    expect(await leggiSintonia('2026-11-02')).toBeNull();
  });

  it('un fallimento SQLite in scrittura non lascia righe a metà e non blocca la conferma successiva', async () => {
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_SINTONIA);
    globalThis.fetch = jest.fn(async (_url, init) => ({ ok: true, status: 200,
      json: async () => corpo(JSON.parse(init!.body as string).confermaId) })) as unknown as typeof fetch;
    const reale = SQLite.openDatabaseAsync;
    let fallita = false;
    const apertura = jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementation(async (...argomenti) => {
      const c = await reale(...argomenti);
      return { ...c, runAsync: async (sql: string, ...p: unknown[]) => {
        if (!fallita && sql.startsWith('INSERT OR REPLACE INTO sintonia_risposte')) { fallita = true; throw new Error('disco pieno'); }
        return (c.runAsync as (s: string, ...q: unknown[]) => unknown)(sql, ...p);
      } } as typeof c;
    });
    const errori = jest.spyOn(console, 'error').mockImplementation(() => {});
    const avvisi = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(await confermaSintoniaConDati(dati, { stati, zone: [] }, voci)).toEqual({ salvata: null, errore: 'servizio' });
      expect(await leggiSintonia('2026-11-01')).toBeNull();
      expect(await db.getAllAsync('SELECT * FROM sintonia_risposte')).toEqual([]);
      const dopo = await confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
      expect(dopo.salvata?.risposta.proposte.mente?.praticaIds).toEqual(['prova']);
      expect((await leggiSintonia('2026-11-01'))?.selezioni.stati).toEqual(stati);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(errori).not.toHaveBeenCalled();
      expect(avvisi).not.toHaveBeenCalled();
    } finally { apertura.mockRestore(); errori.mockRestore(); avvisi.mockRestore(); }
  });

  it('un ripristino del backup durante una conferma prevale sulla risposta arrivata dopo', async () => {
    const { arrivata, rispondi } = reteSospesa();
    const istantanea = await esportaDati(); // nessuna sintonia salvata
    const conferma = confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
    await arrivata(1);
    await ripristinaDati(istantanea);
    rispondi(0);
    expect((await conferma).salvata).toBeNull();
    expect(await leggiSintonia('2026-11-01')).toBeNull();
    expect(await esportaDati()).toEqual(istantanea);
  });

  it('una nuova conferma identica dopo il ripristino non riabilita la richiesta precedente', async () => {
    const { arrivata, rispondi } = reteSospesa();
    const istantanea = await esportaDati();
    const prima = confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
    await arrivata(1);
    await ripristinaDati(istantanea);
    const nuova = confermaSintoniaConDati({ ...dati, sessioni: [{ tipo: 'meditazione', durataEffettivaSec: 500 }] }, { stati, zone: [] }, voci);
    await arrivata(2);
    rispondi(0);
    const vecchia = await prima;
    const primaDellaNuovaRisposta = await leggiSintonia('2026-11-01');
    rispondi(1);
    const corrente = await nuova;
    expect(vecchia.salvata).toBeNull();
    expect(primaDellaNuovaRisposta).toBeNull();
    expect(corrente.salvata?.selezioni.stati).toEqual(stati);
    expect(await leggiSintonia('2026-11-01')).toEqual(corrente.salvata);
  });
});

describe('identità della conferma', () => {
  const rete = () => {
    const f = jest.fn(async (_url: unknown, init: { body: string }) => {
      const r = JSON.parse(init.body);
      return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId,
        proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } }) };
    });
    globalThis.fetch = f as unknown as typeof fetch;
    return f;
  };
  it.each([
    ['un cambio di fascia oraria', { ...dati, adesso: new Date('2026-11-01T11:50:00') }, { ...dati, adesso: new Date('2026-11-01T12:05:00') }],
    ['una sessione registrata', dati, { ...dati, sessioni: [{ praticaId: 'prova', tipo: 'meditazione', durataEffettivaSec: 900 }] }]
  ])('dopo %s le stesse scelte non sono obsolete e non producono una nuova chiamata', async (_nome, prima, dopo) => {
    const f = rete();
    const a = await confermaSintoniaConDati(prima, { stati, zone: [] }, voci);
    expect((await rileggiSintoniaConDati(dopo, voci))?.obsoleta).toBe(false);
    const b = await confermaSintoniaConDati(dopo, { stati: [...stati].reverse(), zone: [] }, voci);
    expect(b).toEqual(a);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('un cambio dei dati di sicurezza rende la conferma obsoleta', async () => {
    rete();
    await confermaSintoniaConDati(dati, { stati, zone: [] }, voci);
    expect((await rileggiSintoniaConDati({ ...dati, cercandoAttivamente: true }, voci))?.obsoleta).toBe(true);
    expect((await rileggiSintoniaConDati({ ...dati, tradizioniAttive: ['yoga', 'gelug_ngalso'] }, voci))?.obsoleta).toBe(true);
  });
});

describe('riga sintonia riletta', () => {
  async function inserisci(selezioni: string, risposta: string) {
    const db = await SQLite.openDatabaseAsync('lungta.db');
    await db.execAsync(SCHEMA_SINTONIA);
    await db.runAsync('INSERT INTO sintonia VALUES (?, ?, ?, ?, ?)', ['2026-11-01', selezioni, 'impronta', risposta, 1]);
  }
  const buona = JSON.stringify({ versione: 2, tipo: 'sintonia', confermaId: 'impronta',
    proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } });
  it.each([
    ['risposta null', '{"stati":[],"zone":[]}', 'null'],
    ['versione sconosciuta', '{"stati":[],"zone":[]}', buona.replace('"versione":2', '"versione":3')],
    ['tipo diverso', '{"stati":[],"zone":[]}', buona.replace('"tipo":"sintonia"', '"tipo":"altro"')],
    ['proposte assenti', '{"stati":[],"zone":[]}', '{"versione":2,"tipo":"sintonia","confermaId":"impronta"}'],
    ['testo non stringa', '{"stati":[],"zone":[]}', buona.replace('"testo":"Pratica di prova."', '"testo":7')],
    ['selezioni null', 'null', buona],
    ['selezioni senza zone', '{"stati":[]}', buona],
    ['etichetta malformata', '{"stati":[{"id":3}],"zone":[]}', buona]
  ])('una riga con %s è trattata come assente', async (_nome, selezioni, risposta) => {
    await inserisci(selezioni, risposta);
    expect(await leggiSintonia('2026-11-01')).toBeNull();
    expect(await rileggiSintoniaConDati(dati, voci)).toBeNull();
  });
});

describe('cache della conferma', () => {
  const vociConEsclusa = [...voci, { ...voci.find(v => v.id === 'prova')!, id: 'esclusa', nome: 'Pratica esclusa', richiedeIniziazione: true }] as VoceKb[];
  const reteValida = () => jest.fn(async (_url: unknown, init: { body: string }) => {
    const r = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId,
      proposte: { corpo: null, mente: { testo: 'Pratica di prova.', praticaIds: ['prova'] }, spirituale: null } }) };
  });
  // Passa dal ripristino del backup: la riga torna con la stessa data e impronta.
  async function alteraCache(altera: (risposta: string) => string) {
    const istantanea = await esportaDati();
    const [riga] = istantanea.tabelle.sintonia_risposte;
    expect(riga).toBeDefined();
    istantanea.tabelle.sintonia_risposte = [{ ...riga, risposta: altera(riga.risposta as string) }];
    await ripristinaDati(istantanea);
  }

  it('una risposta ripristinata con data e impronta uguali ma un ID escluso non viene restituita', async () => {
    const rete = reteValida();
    globalThis.fetch = rete as unknown as typeof fetch;
    const prima = await confermaSintoniaConDati(dati, { stati, zone: [] }, vociConEsclusa);
    expect(prima.salvata?.risposta.proposte.mente?.praticaIds).toEqual(['prova']);
    await alteraCache(r => r.replace('"prova"', '"esclusa"'));
    const seconda = await confermaSintoniaConDati(dati, { stati, zone: [] }, vociConEsclusa);
    expect(seconda.salvata?.risposta.proposte.mente?.praticaIds).toEqual(['prova']);
    expect(rete).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['JSON corrotto', () => '{"versione":2,'],
    ['versione sconosciuta', (r: string) => r.replace('"versione":2', '"versione":3')],
    ['tipo diverso', (r: string) => r.replace('"tipo":"sintonia"', '"tipo":"lettura_giorno"')],
    ['confermaId diverso', (r: string) => r.replace(/"confermaId":"[^"]+"/, '"confermaId":"altra"')],
    ['slot senza testo', (r: string) => r.replace('"testo":"Pratica di prova."', '"testo":""')],
    ['slot con più ID', (r: string) => r.replace('["prova"]', '["prova","prova"]')],
    ['slot non oggetto', (r: string) => r.replace(/"mente":\{[^}]+\}/, '"mente":"prova"')],
    ['slot presente dove non ci sono candidate', (r: string) => r.replace('"corpo":null', '"corpo":{"testo":"x","praticaIds":["prova"]}')],
    ['proposte assenti', () => JSON.stringify({ versione: 2, tipo: 'sintonia', confermaId: 'x' })]
  ])('una cache con %s viene trattata come assente', async (_nome, altera) => {
    const rete = reteValida();
    globalThis.fetch = rete as unknown as typeof fetch;
    const prima = await confermaSintoniaConDati(dati, { stati, zone: [] }, vociConEsclusa);
    await alteraCache(altera);
    const seconda = await confermaSintoniaConDati(dati, { stati, zone: [] }, vociConEsclusa);
    expect(seconda).toEqual(prima);
    expect(rete).toHaveBeenCalledTimes(2);
  });
});
