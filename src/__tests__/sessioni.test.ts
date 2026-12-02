import * as SQLite from 'expo-sqlite';
import { annotaSessione, salvaSessione } from '../lib/sessioni';
import { avvia, ferma, pausa, riprendi } from '../lib/timer';

const T0 = Date.UTC(2026, 9, 29, 7, 0, 0);
const s = (sec: number) => T0 + sec * 1000;

const db = { execAsync: jest.fn(), runAsync: jest.fn(), getAllAsync: jest.fn().mockResolvedValue([{ name: 'pratica_id' }, { name: 'nome' }]) };

beforeEach(() => {
  db.execAsync.mockClear();
  db.runAsync.mockClear();
  (SQLite.openDatabaseAsync as jest.Mock).mockResolvedValue(db);
});

describe('salvaSessione', () => {
  it('sotto i 120 secondi effettivi non scrive nulla', async () => {
    const id = await salvaSessione(ferma(avvia(600, s(0)), s(119)), { tipo: 'meditazione' });
    expect(id).toBeNull();
    expect(db.runAsync).not.toHaveBeenCalled();
  });

  it('da 120 secondi salva inizio, fine, pause e durata effettiva', async () => {
    let t = avvia(600, s(0));
    t = pausa(t, s(30));
    t = riprendi(t, s(50));
    const id = await salvaSessione(ferma(t, s(140)), { tipo: 'meditazione', presetId: 'p1' });

    expect(id).toEqual(expect.any(String));
    const [sql, params] = db.runAsync.mock.calls[0];
    expect(sql).toContain('INSERT INTO sessione');
    expect(params).toEqual([
      id,
      'p1',
      null,
      'meditazione',
      new Date(s(0)).toISOString(),
      new Date(s(140)).toISOString(),
      JSON.stringify([{ da: new Date(s(30)).toISOString(), a: new Date(s(50)).toISOString() }]),
      120
    ]);
  });
});

describe('annotaSessione', () => {
  it('aggiunge nota e stato dopo la sessione', async () => {
    await annotaSessione('abc', { nota: 'mente quieta', statoPost: 'calma' });
    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE sessione SET nota = ?, stato_post = ?'),
      ['mente quieta', 'calma', 'abc']
    );
  });
});
