import { caricaKnowledge, KNOWLEDGE, KnowledgeCompilata } from '../lib/kb';
import { sqliteInMemoria } from '../test-support/sqliteInMemoria';

const rabbia = {
  tipo_voce: 'etichetta_stato',
  id: 'rabbia',
  nome: 'Rabbia',
  chakra: ['chakra-cuore'],
  fonte: { testo: 'Lama Gangchen, Autoguarigione' },
  stato: 'DA_VERIFICARE'
};

const kb = (versione: string, voci: object[]): KnowledgeCompilata => ({ versione, voci });

describe('caricaKnowledge', () => {
  it('una voce valida compare nel database', async () => {
    const db = sqliteInMemoria();
    await caricaKnowledge(db, kb('v1', [rabbia]));
    const riga = await db.getFirstAsync<{ id: string; tipo: string; stato: string; json: string }>(
      'SELECT id, tipo, stato, json FROM voce WHERE id = ?', 'rabbia'
    );
    expect(riga).toEqual({ id: 'rabbia', tipo: 'etichetta_stato', stato: 'DA_VERIFICARE', json: JSON.stringify(rabbia) });
  });

  const ids = async (db: ReturnType<typeof sqliteInMemoria>) =>
    (await db.getAllAsync<{ id: string }>('SELECT id FROM voce ORDER BY id')).map(r => r.id);

  it('con la stessa versione non ricarica', async () => {
    const db = sqliteInMemoria();
    expect(await caricaKnowledge(db, kb('v1', [rabbia]))).toBe(true);
    expect(await caricaKnowledge(db, kb('v1', [rabbia, { ...rabbia, id: 'paura' }]))).toBe(false);
    expect(await ids(db)).toEqual(['rabbia']);
  });

  it('la knowledge base distribuita con l\'app si carica per intero', async () => {
    const db = sqliteInMemoria();
    await caricaKnowledge(db, KNOWLEDGE);
    const conta = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM voce');
    expect(conta?.n).toBe(KNOWLEDGE.voci.length);
    expect(KNOWLEDGE.voci.length).toBeGreaterThan(90);
  });

  it('con una versione nuova sostituisce tutte le voci', async () => {
    const db = sqliteInMemoria();
    await caricaKnowledge(db, kb('v1', [rabbia]));
    expect(await caricaKnowledge(db, kb('v2', [{ ...rabbia, id: 'paura' }]))).toBe(true);
    expect(await ids(db)).toEqual(['paura']);
  });
});
