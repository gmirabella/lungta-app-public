import { schedeDellaFamiglia } from '../lib/archivio';
import { cosaManca, creaPraticaPersonaleIn, elencaPratichePersonaliIn } from '../lib/pratichePersonali';
import { sqliteInMemoria } from '../test-utils/sqliteInMemoria';

describe('pratiche proprie', () => {
  it('una pratica propria salvata torna come scheda verificata della tradizione personale', async () => {
    const db = sqliteInMemoria();
    const id = await creaPraticaPersonaleIn(db, {
      nome: 'Respiro del corso', tipo: 'pranayama', durataMin: 12, istruzioni: 'Come al corso del giovedì.',
      link: 'https://example.org/respiro', famiglia: 'respiro'
    });
    const [scheda] = await elencaPratichePersonaliIn(db);
    expect(scheda).toEqual({
      id, nome: 'Respiro del corso', tipo_voce: 'pratica', tradizione: 'personale', famiglia: 'respiro', tipo: 'pranayama',
      stato: 'verificato', richiedeIniziazione: false, irata: false, durataMin: 12, durataMax: 12,
      istruzioni: 'Come al corso del giovedì.', link: 'https://example.org/respiro', fonte: 'Pratica propria'
    });
    expect(id.startsWith('propria-')).toBe(true);
    expect(schedeDellaFamiglia('respiro', [scheda]).map(s => s.id)).toEqual([id]);
  });

  it('senza famiglia la pratica sta in Altro e i campi facoltativi restano assenti', async () => {
    const db = sqliteInMemoria();
    await creaPraticaPersonaleIn(db, { nome: 'Camminata', tipo: 'meditazione', durataMin: 20 });
    const [scheda] = await elencaPratichePersonaliIn(db);
    expect(scheda.famiglia).toBe('altro');
    expect(scheda).not.toHaveProperty('istruzioni');
    expect(scheda).not.toHaveProperty('link');
  });

  it('rifiuta nome vuoto, durata non valida e link non web', async () => {
    const db = sqliteInMemoria();
    await expect(creaPraticaPersonaleIn(db, { nome: '  ', tipo: 'mantra', durataMin: 10 })).rejects.toThrow();
    await expect(creaPraticaPersonaleIn(db, { nome: 'A', tipo: 'mantra', durataMin: 0 })).rejects.toThrow();
    await expect(creaPraticaPersonaleIn(db, { nome: 'A', tipo: 'mantra', durataMin: 10, link: 'javascript:alert(1)' })).rejects.toThrow();
    expect(await elencaPratichePersonaliIn(db)).toEqual([]);
  });

  it('dice cosa manca a una pratica non ancora salvabile', () => {
    const base = { nome: 'A', tipo: 'mantra' as const, durataMin: 10 };
    expect(cosaManca(base)).toBeNull();
    expect(cosaManca({ ...base, nome: ' ' })).toBe('Servono un nome e i minuti, in numero intero.');
    expect(cosaManca({ ...base, durataMin: 2.5 })).toBe('Servono un nome e i minuti, in numero intero.');
    expect(cosaManca({ ...base, link: 'www.example.org' })).toBe('Il link va scritto per intero, con http:// o https://.');
  });
});
