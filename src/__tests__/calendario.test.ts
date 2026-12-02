import { calcolaTithi } from '../lib/astronomia';
import { CALENDARI_KB, giorniNotevoli, giornoSpeciale, navaratri, testoPuntoSolare, VoceCalendario } from '../lib/calendario';

const ngalso: VoceCalendario = {
  tipo_voce: 'calendario',
  id: 'ngalso-prova',
  ricorrenze_mensili: [
    { giorno_lunare: 8, nome: 'Tara e Buddha della Medicina' },
    { giorno_lunare: 30, nome: 'Luna nuova, Buddha Shakyamuni' }
  ],
  voci: [
    { id: 'losar', nome: 'Losar', tipo: 'ngalso', data: '2027-02-07' },
    { id: 'mancante', nome: 'Festa senza data', tipo: 'ngalso', data: 'CONTENUTO_DA_FORNIRE' }
  ]
};

describe('giornoSpeciale', () => {
  it("l'8° giorno lunare è il giorno di Tara e del Buddha della Medicina", () => {
    expect(giornoSpeciale(new Date(2026, 10, 17), 8, [ngalso])).toEqual({ nome: 'Tara e Buddha della Medicina', tipo: 'ngalso' });
  });

  it('una data del file NgalSo prevale sul giorno lunare calcolato', () => {
    expect(giornoSpeciale(new Date(2027, 1, 7, 9), 30, [ngalso])).toEqual({ nome: 'Losar', tipo: 'ngalso' });
  });

  it('un giorno lunare senza ricorrenza e senza date nel file non è speciale', () => {
    expect(giornoSpeciale(new Date(2026, 10, 20), 11, [ngalso])).toBeNull();
  });
});

const fileNavaratri: VoceCalendario = {
  tipo_voce: 'calendario',
  id: 'navaratri-prova',
  voci: [{ id: 'chaitra', nome: 'Chaitra Navarātri', tipo: 'navaratri', da: '2027-04-07', a: '2027-04-15' }]
};

describe('navaratri', () => {
  it.each([
    ['primo giorno', new Date(2027, 3, 7, 6), 'Chaitra Navarātri'],
    ['ultimo giorno', new Date(2027, 3, 15, 22), 'Chaitra Navarātri'],
    ['giorno prima', new Date(2027, 3, 6, 23), null],
    ['giorno dopo', new Date(2027, 3, 16, 0, 30), null]
  ])('%s', (_, data, atteso) => {
    expect(navaratri(data, [fileNavaratri])?.nome ?? null).toBe(atteso);
  });
});

describe('testoPuntoSolare', () => {
  it.each([
    [{ prossimo: 'solstizio_inverno' as const, traGiorni: 52 }, "Solstizio d'inverno tra 52 giorni"],
    [{ prossimo: 'intermedio_autunno' as const, traGiorni: 1 }, "Metà dell'autunno domani"],
    [{ prossimo: 'equinozio_primavera' as const, traGiorni: 0 }, 'Oggi, equinozio di primavera']
  ])('%o → %s', (punto, atteso) => {
    expect(testoPuntoSolare(punto)).toBe(atteso);
  });
});

describe('giorniNotevoli', () => {
  const novembre = { da: new Date(2026, 10, 1), a: new Date(2026, 11, 1) };
  const conData: VoceCalendario = { ...ngalso, voci: [{ id: 'festa', nome: 'Festa di prova', tipo: 'ngalso', data: '2026-11-15' }] };
  const giorni = giorniNotevoli(novembre, [conData, fileNavaratri]);

  it('segna il giorno intermedio a 225° il 7 novembre', () => {
    expect(giorni).toContainEqual({ data: '2026-11-07', nome: "Metà dell'autunno", tipo: 'solare' });
  });

  it('segna la data del file NgalSo al posto del giorno lunare calcolato', () => {
    expect(giorni.filter(g => g.data === '2026-11-15')).toEqual([{ data: '2026-11-15', nome: 'Festa di prova', tipo: 'ngalso' }]);
  });

  it('segna le ricorrenze nei giorni in cui il giorno lunare del mattino corrisponde', () => {
    const ricorrenze = giorni.filter(g => g.tipo === 'ngalso' && g.data !== '2026-11-15');
    expect(ricorrenze.map(g => g.nome)).toEqual(expect.arrayContaining(['Tara e Buddha della Medicina', 'Luna nuova, Buddha Shakyamuni']));
    for (const g of ricorrenze) {
      const [a, m, d] = g.data.split('-').map(Number);
      const atteso = g.nome.startsWith('Tara') ? 8 : 30;
      expect(calcolaTithi(new Date(a, m - 1, d, 6)).giornoLunare).toBe(atteso);
    }
  });

  it('è in ordine di data e resta dentro il periodo', () => {
    const date = giorni.map(g => g.data);
    expect(date).toEqual([...date].sort());
    expect(date.every(d => d >= '2026-11-01' && d <= '2026-11-30')).toBe(true);
  });
});


it('esclude i calendari da verificare dalla sorgente condivisa con i consigli', () => {
  expect(CALENDARI_KB.every(c => 'stato' in c && c.stato === 'VERIFICATA')).toBe(true);
});
