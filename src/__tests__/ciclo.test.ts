jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

type Moduli = { ciclo: typeof import('../lib/ciclo'); impostazioni: typeof import('../lib/impostazioni') };
let m: Moduli;

beforeEach(() => {
  jest.resetModules();
  m = { ciclo: require('../lib/ciclo'), impostazioni: require('../lib/impostazioni') };
});

describe('impostazioni', () => {
  it('senza nulla di salvato restituisce i valori predefiniti', async () => {
    const i = await m.impostazioni.leggiImpostazioni();
    expect(i.durataCiclo).toBe(28);
    expect(i.durataFlusso).toBe(5);
    expect(i.cercandoAttivamente).toBe(false);
    expect(i.tradizioniAttive.length).toBeGreaterThan(0);
  });

  it('salva e rilegge le modifiche', async () => {
    await m.impostazioni.salvaImpostazioni({ durataCiclo: 31, tradizioniAttive: ['gelug_ngalso', 'yoga'] });
    const i = await m.impostazioni.leggiImpostazioni();
    expect(i.durataCiclo).toBe(31);
    expect(i.durataFlusso).toBe(5);
    expect(i.tradizioniAttive).toEqual(['gelug_ngalso', 'yoga']);
  });
});

describe('inizio del ciclo', () => {
  it('segnare un nuovo inizio spegne "Sto cercando attivamente"', async () => {
    await m.impostazioni.salvaImpostazioni({ cercandoAttivamente: true });
    await m.ciclo.segnaInizioCiclo('2026-10-29');
    expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(false);
  });

  it('ricorda l\'ultimo inizio segnato', async () => {
    expect(await m.ciclo.ultimoInizioCiclo()).toBeNull();
    await m.ciclo.segnaInizioCiclo('2026-09-30');
    await m.ciclo.segnaInizioCiclo('2026-10-29');
    expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-29');
  });

  it('segnare due volte lo stesso giorno non crea doppioni né errori', async () => {
    await m.ciclo.segnaInizioCiclo('2026-10-29');
    await expect(m.ciclo.segnaInizioCiclo('2026-10-29')).resolves.not.toThrow();
    expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-29');
  });

  it('la qualità del momento segue l\'ultimo inizio e le durate salvate', async () => {
    const qualita = { mestruale: 'tempo di raccoglimento', follicolare: 'tempo di slancio', ovulatoria: 'CONTENUTO_DA_FORNIRE', luteale: 'CONTENUTO_DA_FORNIRE' };
    expect(await m.ciclo.momentoDelCiclo(new Date(2026, 9, 29), qualita)).toBeNull();
    await m.ciclo.segnaInizioCiclo('2026-10-29');
    expect(await m.ciclo.momentoDelCiclo(new Date(2026, 9, 30), qualita)).toBe('tempo di raccoglimento');
    await m.impostazioni.salvaImpostazioni({ durataFlusso: 2 });
    expect(await m.ciclo.momentoDelCiclo(new Date(2026, 9, 31, 8), qualita)).toBe('tempo di slancio');
  });
});


it('rifiuta date civili inesistenti, non ISO o future senza scrivere né cambiare le impostazioni', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 10, 1, 9));
  try {
    await m.impostazioni.salvaImpostazioni({ cercandoAttivamente: true });
    for (const data of ['2026-02-30', '2025-02-29', '2026-13-01', '2026-00-01', '2026-10-00', '2026-1-01', '', '2026-11-02']) {
      await expect(m.ciclo.segnaInizioCiclo(data)).rejects.toThrow(/data/i);
      expect(await m.ciclo.ultimoInizioCiclo()).toBeNull();
      expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(true);
    }
  } finally {
    jest.useRealTimers();
  }
});


it('una correzione duplicata o obsoleta lascia intatti entrambi gli inizi', async () => {
  await m.ciclo.segnaInizioCiclo('2026-09-25');
  await m.ciclo.segnaInizioCiclo('2026-10-29');
  await m.impostazioni.salvaImpostazioni({ cercandoAttivamente: true });
  await expect(m.ciclo.correggiUltimoInizioCiclo('2026-09-25', '2026-10-29')).rejects.toThrow(/già presente/);
  await expect(m.ciclo.correggiUltimoInizioCiclo('2026-10-26', '2026-10-28')).rejects.toThrow('L’ultimo inizio è cambiato nel frattempo: la correzione riparte dalla data aggiornata nelle Impostazioni.');
  const db = await require('../lib/connessione').connessioneCiclo();
  expect(await db.getAllAsync('SELECT data FROM inizio_ciclo ORDER BY data')).toEqual([
    { data: '2026-09-25' }, { data: '2026-10-29' }
  ]);
  expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(true);
});

it('la correzione accetta oggi e un giorno bisestile valido, anche senza una data precedente', async () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 10, 1, 9));
  try {
    await m.ciclo.correggiUltimoInizioCiclo('2024-02-29', null);
    expect(await m.ciclo.ultimoInizioCiclo()).toBe('2024-02-29');
    await m.ciclo.correggiUltimoInizioCiclo('2026-11-01', '2024-02-29');
    expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-11-01');
    for (const data of ['2026-02-30', '2026-11-02', '2026-1-01']) {
      await expect(m.ciclo.correggiUltimoInizioCiclo(data, '2026-11-01')).rejects.toThrow(/data/i);
      expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-11-01');
    }
  } finally {
    jest.useRealTimers();
  }
});


it('rifiuta una correzione precedente al penultimo inizio conservando lo storico', async () => {
  await m.ciclo.segnaInizioCiclo('2026-09-25');
  await m.ciclo.segnaInizioCiclo('2026-10-29');
  await expect(m.ciclo.correggiUltimoInizioCiclo('2026-09-24', '2026-10-29')).rejects.toThrow(/successiva/);
  const db = await require('../lib/connessione').connessioneCiclo();
  expect(await db.getAllAsync('SELECT data FROM inizio_ciclo ORDER BY data')).toEqual([
    { data: '2026-09-25' }, { data: '2026-10-29' }
  ]);
});
