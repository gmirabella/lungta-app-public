import { aggiungiIn, ALLENAMENTI, alternaIn, leggiIn, traIn } from '../lib/allenamenti';
import { sqliteInMemoria } from '../test-utils/sqliteInMemoria';

describe('allenamenti', () => {
  it('i tipi sono Muay Thai, Sparring e Yoga in studio', () => {
    expect(ALLENAMENTI).toEqual([
      { tipo: 'muay_thai', nome: 'Muay Thai' },
      { tipo: 'sparring', nome: 'Sparring' },
      { tipo: 'yoga_studio', nome: 'Yoga in studio' }
    ]);
  });

  it('lo yoga in studio si registra e si annulla come gli altri', async () => {
    const db = sqliteInMemoria();
    expect(await alternaIn(db, 'yoga_studio', '2026-10-31')).toBe(true);
    expect(await leggiIn(db, '2026-10-31')).toEqual(['yoga_studio']);
    expect(await alternaIn(db, 'yoga_studio', '2026-10-31')).toBe(false);
    expect(await leggiIn(db, '2026-10-31')).toEqual([]);
  });

  it('un tocco registra l\'allenamento nel giorno indicato', async () => {
    const db = sqliteInMemoria();
    await alternaIn(db, 'muay_thai', '2026-10-29');
    expect(await leggiIn(db, '2026-10-29')).toEqual(['muay_thai']);
  });

  it('un secondo tocco nello stesso giorno annulla la registrazione', async () => {
    const db = sqliteInMemoria();
    expect(await alternaIn(db, 'sparring', '2026-10-29')).toBe(true);
    expect(await alternaIn(db, 'sparring', '2026-10-29')).toBe(false);
    expect(await leggiIn(db, '2026-10-29')).toEqual([]);
  });

  it('giorni e tipi diversi restano indipendenti', async () => {
    const db = sqliteInMemoria();
    await alternaIn(db, 'muay_thai', '2026-10-28');
    await alternaIn(db, 'muay_thai', '2026-10-29');
    await alternaIn(db, 'sparring', '2026-10-29');
    await alternaIn(db, 'muay_thai', '2026-10-29');
    expect(await leggiIn(db, '2026-10-28')).toEqual(['muay_thai']);
    expect(await leggiIn(db, '2026-10-29')).toEqual(['sparring']);
  });

  it('aggiungere un allenamento in un giorno passato lo registra senza annullare quello già presente', async () => {
    const db = sqliteInMemoria();
    await aggiungiIn(db, 'sparring', '2026-10-20');
    await aggiungiIn(db, 'sparring', '2026-10-20');
    expect(await leggiIn(db, '2026-10-20')).toEqual(['sparring']);
  });

  it('elenca gli allenamenti di un intervallo, primo giorno incluso e ultimo escluso', async () => {
    const db = sqliteInMemoria();
    await alternaIn(db, 'muay_thai', '2026-10-25');
    await alternaIn(db, 'muay_thai', '2026-10-26');
    await alternaIn(db, 'sparring', '2026-11-01');
    await alternaIn(db, 'sparring', '2026-11-02');
    expect(await traIn(db, '2026-10-26', '2026-11-02')).toEqual([
      { data: '2026-10-26', tipo: 'muay_thai' },
      { data: '2026-11-01', tipo: 'sparring' }
    ]);
  });
});
