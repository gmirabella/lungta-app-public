import { cifra, decifra, ErroreBackup } from '../lib/backup/cifra';

// Parametri scrypt ridotti per tenere i test veloci; in produzione restano quelli predefiniti.
const VELOCE = { N: 2 ** 10, r: 8, p: 1 };

describe('cifratura del backup', () => {
  it('con la stessa passphrase restituisce il testo originale', async () => {
    const file = await cifra('{"sessione":[]}', 'luna nuova', VELOCE);
    expect(file).not.toContain('sessione');
    expect(await decifra(file, 'luna nuova')).toBe('{"sessione":[]}');
  });

  it('con una passphrase sbagliata rifiuta il file', async () => {
    const file = await cifra('{}', 'luna nuova', VELOCE);
    await expect(decifra(file, 'luna piena')).rejects.toMatchObject({ codice: 'non_leggibile' });
  });

  it('rifiuta un file con i dati cifrati manomessi', async () => {
    const file = JSON.parse(await cifra('{"a":1}', 'luna nuova', VELOCE));
    const byte = atob(file.dati);
    file.dati = btoa(String.fromCharCode(byte.charCodeAt(0) ^ 1) + byte.slice(1));
    await expect(decifra(JSON.stringify(file), 'luna nuova')).rejects.toBeInstanceOf(ErroreBackup);
  });

  it('rifiuta un file che non è un backup di Lung-ta', async () => {
    await expect(decifra('{"altro":true}', 'luna nuova')).rejects.toMatchObject({ codice: 'formato' });
    await expect(decifra('non json', 'luna nuova')).rejects.toMatchObject({ codice: 'formato' });
  });

  it('rifiuta parametri di derivazione fuori misura senza calcolarli', async () => {
    const file = JSON.parse(await cifra('{}', 'luna nuova', VELOCE));
    file.scrypt.N = 2 ** 24;
    await expect(decifra(JSON.stringify(file), 'luna nuova')).rejects.toMatchObject({ codice: 'formato' });
  });
});
