import { aggiornaPresetIn, cancellaPresetIn, creaPresetIn, elencaPresetIn, presetRecentiIn, semeSeVuotaIn } from '../lib/preset';
import { SCHEMA_SESSIONE } from '../lib/sessioni';
import { sqliteInMemoria } from '../test-utils/sqliteInMemoria';

describe('preset', () => {
  it('un preset creato compare nell\'elenco con i suoi campi', async () => {
    const db = sqliteInMemoria();
    const id = await creaPresetIn(db, { nome: '10 min · pioggia', durataSec: 600, campana: true, famiglia: 'timer' });
    expect(await elencaPresetIn(db)).toEqual([
      { id, nome: '10 min · pioggia', durataSec: 600, campana: true, famiglia: 'timer' }
    ]);
  });

  it('modifica nome, durata, campana e famiglia', async () => {
    const db = sqliteInMemoria();
    const id = await creaPresetIn(db, { nome: 'Pioggia', durataSec: 600, campana: true, famiglia: 'timer' });
    await aggiornaPresetIn(db, id, { nome: 'Respiro lento', durataSec: 900, campana: false, famiglia: 'respiro' });
    expect(await elencaPresetIn(db)).toEqual([
      { id, nome: 'Respiro lento', durataSec: 900, campana: false, famiglia: 'respiro' }
    ]);
  });

  it('cancella solo il preset indicato', async () => {
    const db = sqliteInMemoria();
    const a = await creaPresetIn(db, { nome: 'A', durataSec: 600, campana: true });
    const b = await creaPresetIn(db, { nome: 'B', durataSec: 300, campana: false });
    await cancellaPresetIn(db, a);
    expect((await elencaPresetIn(db)).map(p => p.id)).toEqual([b]);
  });

  it('con la tabella vuota semina Autoguarigione II corto (15 min), lungo (30 min) e Tara Verde (10 min) e i due yoga con campana', async () => {
    const db = sqliteInMemoria();
    await semeSeVuotaIn(db);
    const elenco = await elencaPresetIn(db);
    expect(elenco.map(p => [p.nome, p.durataSec, p.campana, p.famiglia])).toEqual([
      ['Autoguarigione II · corto', 900, true, 'autoguarigione'],
      ['Autoguarigione II · lungo', 1800, true, 'autoguarigione'],
      ['Tara Verde · mantra', 600, true, 'tara'],
      ['Yoga nidra', 1200, true, 'yoga'],
      ['Yoga · pratica d’autunno', 1800, true, 'yoga']
    ]);
  });

  it('non semina se esiste già un preset, e due semine non duplicano', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, { nome: 'Mio', durataSec: 300, campana: false });
    await semeSeVuotaIn(db);
    expect((await elencaPresetIn(db)).map(p => p.nome)).toEqual(['Mio']);

    const vuoto = sqliteInMemoria();
    await semeSeVuotaIn(vuoto);
    await semeSeVuotaIn(vuoto);
    expect(await elencaPresetIn(vuoto)).toHaveLength(5);
  });

  describe('ripresa rapida', () => {
    async function usato(db: ReturnType<typeof sqliteInMemoria>, presetId: string, fine: string) {
      await db.execAsync(SCHEMA_SESSIONE);
      await db.runAsync(
        `INSERT INTO sessione (id, preset_id, tipo, inizio, fine, pause, durata_effettiva_sec) VALUES (?, ?, 'meditazione', ?, ?, '[]', 600)`,
        [`${presetId}-${fine}`, presetId, fine, fine]
      );
    }

    it('mette prima i preset usati più di recente, senza ripetizioni', async () => {
      const db = sqliteInMemoria();
      const a = await creaPresetIn(db, { nome: 'A', durataSec: 600, campana: true });
      const b = await creaPresetIn(db, { nome: 'B', durataSec: 600, campana: true });
      await usato(db, a, '2026-10-27T07:00:00.000Z');
      await usato(db, b, '2026-10-28T07:00:00.000Z');
      await usato(db, a, '2026-10-29T07:00:00.000Z');
      expect((await presetRecentiIn(db, 3)).map(p => p.nome)).toEqual(['A', 'B']);
    });

    it('un preset appena creato compare anche se non è ancora stato usato', async () => {
      const db = sqliteInMemoria();
      const usatoId = await creaPresetIn(db, { nome: 'Usato', durataSec: 600, campana: true });
      await usato(db, usatoId, '2026-10-29T07:00:00.000Z');
      await creaPresetIn(db, { nome: 'Nuovo', durataSec: 300, campana: false });
      expect((await presetRecentiIn(db, 3)).map(p => p.nome)).toEqual(['Usato', 'Nuovo']);
    });

    it('rispetta il limite', async () => {
      const db = sqliteInMemoria();
      for (const nome of ['A', 'B', 'C', 'D']) await creaPresetIn(db, { nome, durataSec: 60, campana: false });
      expect(await presetRecentiIn(db, 3)).toHaveLength(3);
    });
  });
});
