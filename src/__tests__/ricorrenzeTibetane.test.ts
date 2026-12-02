import { dataTibetana } from '../lib/tibetano';
import { RICORRENZE_PHUGPA, ricorrenzePhugpa } from '../lib/ricorrenzeTibetane';

// Confronto indipendente dal calcolo: date pubblicate da Tibetan Nuns Project.
// 2024: https://tnp.org/important-tibetan-buddhist-holidays-in-2024/
// 2025: https://tnp.org/important-tibetan-buddhist-holidays-in-2025/
// 2026: https://tnp.org/important-tibetan-buddhist-holidays-in-2026/ (Lhabab 2026 anche in kunpen.ngalso.org)
// Per Lhabab Düchen 2025 alcune agenzie riportano il 12 novembre; TNP riporta l'11.
// Chötrul Düchen: Tushita Meditation Centre, Dharamsala (FPMT), https://tushita.info/events/chotrul-duchen-2020/
// e https://tushita.info/events/chotrul-duchen-2024/.
// Chökhor 2024 (9 luglio) cade nel mese 6 intercalare ed è il primo di un giorno doppio: conferma pubblicata sia della
// regola del primo mese sia di quella del primo giorno (Buddha Weekly segnala il 9 o il 10 secondo il calendario).
const PUBBLICATE: Record<string, string> = {
  'chotrul-duchen:2020': '2020-03-09', 'chotrul-duchen:2024': '2024-02-24',
  'losar:2024': '2024-02-10', 'saga-dawa-duchen:2024': '2024-05-23', 'chokhor-duchen:2024': '2024-07-09', 'lhabab-duchen:2024': '2024-11-22',
  'losar:2025': '2025-02-28', 'saga-dawa-duchen:2025': '2025-06-11', 'chokhor-duchen:2025': '2025-07-28', 'lhabab-duchen:2025': '2025-11-11',
  'losar:2026': '2026-02-18', 'saga-dawa-duchen:2026': '2026-05-31', 'chokhor-duchen:2026': '2026-07-18', 'lhabab-duchen:2026': '2026-11-01'
};

describe('ricorrenze tibetane Phugpa', () => {
  const tutte = ricorrenzePhugpa('2020-01-01', '2027-01-01');
  const annuale = (id: string, anno: number) => tutte.filter(o => o.ricorrenza.id === id && o.data.startsWith(String(anno)));

  it('Losar e Düchen coincidono con le date pubblicate 2020-2026', () => {
    for (const [chiave, data] of Object.entries(PUBBLICATE)) {
      const [id, anno] = chiave.split(':');
      expect(`${chiave}:${annuale(id, Number(anno)).map(o => o.data).join(',')}`).toBe(`${chiave}:${data}`);
    }
  });

  it('il mese di Saga Dawa ha i confini pubblicati (TNP 2025 e 2026)', () => {
    expect(dataTibetana('2025-05-28')).toMatchObject({ mese: 4, giorno: 1 });
    expect(dataTibetana('2025-05-27').mese).toBe(3);
    expect(dataTibetana('2025-06-25').mese).toBe(4);
    expect(dataTibetana('2025-06-26').mese).toBe(5);
    expect(dataTibetana('2026-05-17').mese).toBe(4);
    expect(dataTibetana('2026-06-15').mese).toBe(4);
  });

  it('ogni ricorrenza ha significato e fonte https', () => {
    expect(RICORRENZE_PHUGPA.map(r => r.id)).toEqual(['losar', 'chotrul-duchen', 'saga-dawa-duchen', 'chokhor-duchen', 'lhabab-duchen',
      'giorno-8', 'giorno-10', 'giorno-15', 'giorno-25', 'giorno-30']);
    for (const r of RICORRENZE_PHUGPA) {
      expect(r.significato.length).toBeGreaterThan(20);
      expect(r.fonte.url).toMatch(/^https:\/\//);
    }
  });

  it('le ricorrenze mensili cadono una volta per mese, nel giorno tibetano dichiarato', () => {
    const decimi = tutte.filter(o => o.ricorrenza.id === 'giorno-10' && o.data >= '2025-02-28' && o.data < '2026-02-18');
    expect(decimi).toHaveLength(12);
    for (const o of decimi) {
      expect(o.dataTibetana.giorno).toBe(10);
      if (o.caso === 'regolare') expect(dataTibetana(o.data).giorno).toBe(10);
    }
  });

  it('un giorno saltato si osserva il giorno prima, un giorno doppio nel primo dei due (Janson §11)', () => {
    // 2012, mese 3: il 17 è saltato. Mese 12: il 17 è doppio (Janson, Tabella 8). Nessuna ricorrenza su quei giorni:
    // si verifica la regola sul 15 e sul 25, che nel 2012 sono regolari, e sui casi costruiti dal calendario 2012.
    const anno2012 = ricorrenzePhugpa('2012-02-22', '2013-02-11');
    const saltati = anno2012.filter(o => o.caso === 'saltato');
    const doppi = anno2012.filter(o => o.caso === 'doppio');
    expect(saltati.length + doppi.length).toBeGreaterThan(0);
    for (const o of saltati) expect(dataTibetana(o.data)).toMatchObject({ giorno: o.dataTibetana.giorno - 1 === 0 ? 30 : o.dataTibetana.giorno - 1 });
    for (const o of doppi) expect(dataTibetana(o.data)).toMatchObject({ giorno: o.dataTibetana.giorno, giornoDoppio: 'primo' });
    // 2012, mese 2: il 25 è saltato (Tabella 8), quindi il giorno delle Ḍākinī cade sul 24.
    const dakini = anno2012.find(o => o.ricorrenza.id === 'giorno-25' && o.dataTibetana.mese === 2)!;
    expect(dakini.caso).toBe('saltato');
    expect(dataTibetana(dakini.data)).toMatchObject({ mese: 2, giorno: 24 });
  });

  it('in un anno con mese intercalare la ricorrenza annuale cade nel primo dei due mesi con quel numero', () => {
    // Inizialmente il test seguiva Janson §11 ("di solito non nei mesi intercalari", regola non verificata dall'autore).
    // Le date pubblicate la smentiscono, quindi il test è stato invertito:
    // 2016, mese 4 intercalare: Saga Dawa Düchen il 21 maggio (TNP, https://tnp.org/saga-dawa-may-21-2016/);
    // 2019, mese 1 intercalare: Chötrul Düchen il 19 febbraio (Tushita, Dharamsala, https://tushita.info/?p=49287);
    // 2024, mese 6 intercalare: Chökhor Düchen il 9 luglio (tabella sopra).
    const casi: [string, string, string, string][] = [
      ['saga-dawa-duchen', '2016-01-01', '2017-01-01', '2016-05-21'],
      ['chotrul-duchen', '2019-01-01', '2020-01-01', '2019-02-19'],
      ['chokhor-duchen', '2024-01-01', '2025-01-01', '2024-07-09']
    ];
    for (const [id, da, a, data] of casi) {
      const trovate = ricorrenzePhugpa(da, a).filter(o => o.ricorrenza.id === id);
      expect(`${id}:${trovate.map(o => o.data).join(',')}`).toBe(`${id}:${data}`);
      expect(trovate[0].dataTibetana.meseIntercalare).toBe(true);
    }
    // 2000: Losar nel primo giorno del mese 1 intercalare (Janson, nota 28); Chötrul nello stesso mese.
    const anno2000 = ricorrenzePhugpa('2000-02-06', '2000-05-01');
    expect(anno2000.find(o => o.ricorrenza.id === 'losar')!.data).toBe('2000-02-06');
    const chotrul = anno2000.filter(o => o.ricorrenza.id === 'chotrul-duchen');
    expect(chotrul).toHaveLength(1);
    expect(chotrul[0].dataTibetana.meseIntercalare).toBe(true);
  });

  it('fuori copertura non produce ricorrenze', () => {
    expect(ricorrenzePhugpa('1900-01-01', '1927-03-04')).toEqual([]);
    expect(ricorrenzePhugpa('2047-03-01', '2048-01-01')).toEqual([]);
  });
});
