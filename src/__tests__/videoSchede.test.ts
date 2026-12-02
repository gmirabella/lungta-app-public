import kb from '../kb/kb.json';
import { presetDaScheda, Scheda, schedaPerId } from '../lib/archivio';
import { avviabile, presetGiaSalvato } from '../lib/scheda';
import { idYoutube } from '../lib/youtube';

// Le voci visibili della knowledge base reale che portano un link YouTube.
const conYoutube = (kb.voci as unknown as Scheda[])
  .filter(v => schedaPerId(v.id) !== null)
  .filter(v => typeof v.link === 'string' && /youtu\.?be/.test(v.link));

describe('ogni scheda con un video YouTube porta al timer con il video', () => {
  it('la knowledge base ha schede con video, comprese quelle video-*', () => {
    expect(conYoutube.length).toBeGreaterThan(3);
    expect(conYoutube.some(v => v.id.startsWith('video-'))).toBe(true);
  });

  it.each(conYoutube.map(v => [v.id, v] as const))('%s: id YouTube valido, timer avviabile, link passato al preset', (_id, v) => {
    expect(idYoutube(String(v.link))).not.toBeNull();
    expect(avviabile(v)).toBe(true);
    expect(presetDaScheda(v).link).toBe(v.link);
  });

  it('un riferimento senza video non ha il timer; una pratica sì', () => {
    expect(avviabile({ id: 'r', nome: 'Rif', tipo_voce: 'riferimento', stato: 'verificato' } as Scheda)).toBe(false);
    expect(avviabile({ id: 'p', nome: 'Pratica', tipo_voce: 'pratica', stato: 'verificato' } as Scheda)).toBe(true);
  });

  it('la durata proposta è quella della scheda; senza, nessuna durata inventata', () => {
    const tara = schedaPerId('tara-verde-recitazione')!.scheda;
    expect(presetDaScheda(tara).durataSec).toBe(Number(tara.durataMin) * 60);
    expect(presetDaScheda(schedaPerId('video-yoga-nidra-utente')!.scheda).durataSec).toBeUndefined();
  });

  it('il riuso non aggancia un preset della stessa scheda con un altro link', () => {
    const v = conYoutube[0];
    const dati = presetDaScheda(v);
    const altro = { ...dati, id: 'x', link: 'https://www.youtube.com/watch?v=xxxxxxxxxxx' };
    expect(presetGiaSalvato(dati, [altro])).toBeUndefined();
    expect(presetGiaSalvato(dati, [{ ...dati, id: 'y' }])?.id).toBe('y');
  });
});

describe('pratiche proprie con un video', () => {
  it('portano link e durata al preset e aprono il timer', async () => {
    const { creaPraticaPersonaleIn, elencaPratichePersonaliIn } = jest.requireActual('../lib/pratichePersonali');
    const { sqliteInMemoria } = jest.requireActual('../test-utils/sqliteInMemoria');
    const db = sqliteInMemoria();
    await creaPraticaPersonaleIn(db, { nome: 'Il mio mantra', tipo: 'mantra', durataMin: 12, link: 'https://youtu.be/eBopONbgNpQ' });
    const [mia] = await elencaPratichePersonaliIn(db);

    expect(avviabile(mia)).toBe(true);
    expect(presetDaScheda(mia)).toMatchObject({ nome: 'Il mio mantra', durataSec: 720, link: 'https://youtu.be/eBopONbgNpQ' });
    expect(idYoutube(presetDaScheda(mia).link!)).toBe('eBopONbgNpQ');
  });
});
