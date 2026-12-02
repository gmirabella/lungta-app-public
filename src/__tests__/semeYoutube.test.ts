import { cancellaPresetIn, creaPresetIn, elencaPresetIn, migraSemeIn, semeSeVuotaIn } from '../lib/preset';
import { sqliteInMemoria } from '../test-utils/sqliteInMemoria';

const CORTO = 'https://www.youtube.com/watch?v=APUaYeRC8g8&t=2s';
const LUNGO = 'https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s';
const TARA = 'https://www.youtube.com/watch?v=eBopONbgNpQ&t=122s';
const AUTUNNO = 'https://www.youtube.com/watch?v=qm-76fkIrVY';
const NIDRA = 'https://www.youtube.com/watch?v=AKNFGJmXvhg';

const vista = async (db: ReturnType<typeof sqliteInMemoria>) =>
  (await elencaPresetIn(db)).map(p => [p.nome, p.famiglia, p.durataSec, p.link, p.modalita]);

describe('seme con i video YouTube', () => {
  it('un database nuovo riceve corta, lunga, Tara Verde e i due yoga, tutti con il loro video', async () => {
    const db = sqliteInMemoria();
    await semeSeVuotaIn(db);
    await migraSemeIn(db);

    expect(await vista(db)).toEqual([
      ['Autoguarigione II · corto', 'autoguarigione', 900, CORTO, 'timer'],
      ['Autoguarigione II · lungo', 'autoguarigione', 1800, LUNGO, 'timer'],
      ['Tara Verde · mantra', 'tara', 600, TARA, 'timer'],
      ['Yoga nidra', 'yoga', 1200, NIDRA, 'timer'],
      ['Yoga · pratica d’autunno', 'yoga', 1800, AUTUNNO, 'timer']
    ]);
  });

  it('un database con il seme vecchio riceve i link senza toccare i preset dell’utente', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, { nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione', praticaId: 'autoguarigione-ngalso-ii', modalita: 'timer', durataSec: 900, campana: true });
    await creaPresetIn(db, { nome: 'Autoguarigione II · lungo', famiglia: 'autoguarigione', praticaId: 'autoguarigione-ngalso-ii', modalita: 'timer', link: LUNGO, durataSec: 1800, campana: true });
    await creaPresetIn(db, { nome: 'Mio', durataSec: 300, campana: false, link: 'https://www.youtube.com/watch?v=xxxxxxxxxxx' });

    await migraSemeIn(db);
    await migraSemeIn(db);

    expect(await vista(db)).toEqual([
      ['Autoguarigione II · corto', 'autoguarigione', 900, CORTO, 'timer'],
      ['Autoguarigione II · lungo', 'autoguarigione', 1800, LUNGO, 'timer'],
      ['Mio', undefined, 300, 'https://www.youtube.com/watch?v=xxxxxxxxxxx', undefined],
      ['Tara Verde · mantra', 'tara', 600, TARA, 'timer'],
      ['Yoga nidra', 'yoga', 1200, NIDRA, 'timer'],
      ['Yoga · pratica d’autunno', 'yoga', 1800, AUTUNNO, 'timer']
    ]);
  });

  it('un preset con lo stesso video già salvato dall’utente non viene duplicato', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, { nome: 'Il mio nidra', durataSec: 900, campana: false, link: 'https://youtu.be/AKNFGJmXvhg' });

    await migraSemeIn(db);

    const nidra = (await elencaPresetIn(db)).filter(p => p.link?.includes('AKNFGJmXvhg'));
    expect(nidra.map(p => p.nome)).toEqual(['Il mio nidra']);
  });

  it('un preset dell’utente con lo stesso nome ma un’altra pratica non viene toccato', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, { nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione', durataSec: 300, campana: false });

    await migraSemeIn(db);

    expect((await vista(db))[0]).toEqual(['Autoguarigione II · corto', 'autoguarigione', 300, undefined, undefined]);
  });

  it('la migrazione avviene una volta sola: un preset cancellato dopo non torna', async () => {
    const db = sqliteInMemoria();
    await semeSeVuotaIn(db);
    await migraSemeIn(db);
    const tara = (await elencaPresetIn(db)).find(p => p.famiglia === 'tara')!;
    await cancellaPresetIn(db, tara.id);

    await migraSemeIn(db);

    expect((await elencaPresetIn(db)).some(p => p.famiglia === 'tara')).toBe(false);
  });
});

describe('seme collegato alle voci della knowledge base', () => {
  it('Tara Verde e i due yoga puntano alle loro schede, con lo stesso video', async () => {
    const { schedaPerId } = jest.requireActual('../lib/archivio');
    const db = sqliteInMemoria();
    await semeSeVuotaIn(db);
    const elenco = await elencaPresetIn(db);
    const collegati = elenco.filter(p => ['tara', 'yoga'].includes(p.famiglia ?? ''));

    expect(collegati.map(p => [p.nome, p.praticaId])).toEqual([
      ['Tara Verde · mantra', 'tara-verde-recitazione'],
      ['Yoga nidra', 'video-yoga-nidra-utente'],
      ['Yoga · pratica d’autunno', 'video-yoga-autunno-saraswati']
    ]);
    for (const p of collegati) expect(schedaPerId(p.praticaId!)?.scheda.link).toBe(p.link);
  });

  it('il link della corta coincide con quello della scheda del video NgalSo', async () => {
    const { schedaPerId } = jest.requireActual('../lib/archivio');
    const db = sqliteInMemoria();
    await semeSeVuotaIn(db);
    const corto = (await elencaPresetIn(db)).find(p => p.nome === 'Autoguarigione II · corto')!;
    expect(corto.link).toBe(schedaPerId('video-ngalso-senza-musica')?.scheda.link);
  });
});

describe('migrazione del seme, casi di revisione', () => {
  const vecchioCorto = { nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', modalita: 'timer' as const, durataSec: 900, campana: true };
  const vecchioLungo = { nome: 'Autoguarigione II · lungo', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', modalita: 'timer' as const, link: LUNGO, durataSec: 1800, campana: true };

  it('un preset del seme vecchio cancellato dall’utente non viene ricreato; arrivano solo le voci nuove', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, vecchioCorto);

    await migraSemeIn(db);

    expect((await elencaPresetIn(db)).map(p => p.nome)).toEqual([
      'Autoguarigione II · corto', 'Tara Verde · mantra', 'Yoga nidra', 'Yoga · pratica d’autunno'
    ]);
  });

  it('un link messo dall’utente su un preset del seme non viene sovrascritto', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, { ...vecchioCorto, link: 'https://www.youtube.com/watch?v=mioVideo123' });
    await creaPresetIn(db, vecchioLungo);

    await migraSemeIn(db);

    const corto = (await elencaPresetIn(db)).find(p => p.nome === 'Autoguarigione II · corto')!;
    expect(corto.link).toBe('https://www.youtube.com/watch?v=mioVideo123');
  });

  it('due migrazioni sovrapposte non duplicano i preset', async () => {
    const db = sqliteInMemoria();
    await creaPresetIn(db, vecchioCorto);
    await creaPresetIn(db, vecchioLungo);

    await Promise.all([migraSemeIn(db), migraSemeIn(db)]);

    const nomi = (await elencaPresetIn(db)).map(p => p.nome);
    expect(nomi).toEqual([...new Set(nomi)]);
    expect(nomi).toHaveLength(5);
  });
});
