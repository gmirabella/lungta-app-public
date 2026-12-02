import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));

import { dataNelFuso, eventiCalendario, leggiFiltriCalendario, salvaFiltriCalendario, SCHEMA_CALENDARIO, SISTEMI_CALENDARIO } from '../lib/calendarioUnificato';
import { connessioneCiclo } from '../lib/connessione';
import { VoceCalendario } from '../lib/calendario';
import { CalendarioUnificato } from '../ui/CalendarioUnificato';
import { svuota } from '../test/sqliteFinto';
import { salvaLuogo } from '../lib/luogo';

const novembre = { da: new Date(2026, 10, 1), a: new Date(2026, 11, 1) };
// Il 1° novembre 2026 tutto novembre è corrente; i mesi precedenti sono passati e restano completi.
const primoNovembre = new Date(2026, 10, 1, 9);
const fonte = { testo: 'Fonte di prova', url: 'https://kunpen.ngalso.org/calendario-tibetano/' };
beforeEach(() => svuota());

it('la luna nuova nota conserva l’istante UTC e cambia giorno civile col fuso', () => {
  // NASA/GSFC, Phases of the Moon: 2001 to 2025, UT.
  // https://eclipse.gsfc.nasa.gov/phase/phase2001gmt.html : 2 ottobre 2024, 18:49 UT.
  const ottobre = { da: new Date(2024, 9, 1), a: new Date(2024, 10, 1) };
  const roma = eventiCalendario(ottobre, [], 'Europe/Rome').find(e => e.nome === 'Luna nuova')!;
  const sydney = eventiCalendario(ottobre, [], 'Australia/Sydney').find(e => e.nome === 'Luna nuova')!;
  expect(Math.abs(new Date(roma.istanteUtc!).getTime() - Date.parse('2024-10-02T18:49:00Z'))).toBeLessThan(5 * 60000);
  expect(roma.data).toBe('2024-10-02');
  expect(sydney.data).toBe('2024-10-03');
  expect(sydney.id).toBe(roma.id);
  expect(roma.convenzione).toContain('non è un giorno del calendario Phugpa');
});

it('due ricorrenze nella stessa data restano distinte dal punto solare, senza inventare orari', () => {
  const calendario: VoceCalendario = { tipo_voce: 'calendario', id: 'prova', stato: 'VERIFICATA', fonte, voci: [
    { id: 'uno', nome: 'Ricorrenza di prova uno', tipo: 'ngalso', data: '2026-11-07' },
    { id: 'due', nome: 'Ricorrenza di prova due', tipo: 'ngalso', data: '2026-11-07' }
  ] };
  const eventi = eventiCalendario(novembre, [calendario], 'Europe/Rome').filter(e => e.data === '2026-11-07');
  // Due ricorrenze, il punto solare e il termine solare cinese Lìdōng.
  expect(eventi).toHaveLength(4);
  expect(new Set(eventi.map(e => e.id)).size).toBe(4);
  for (const evento of eventi.filter(e => e.sistema === 'tibetano_ngalso')) {
    expect(evento.istanteUtc).toBeUndefined();
    expect(evento.fuso).toBeUndefined();
    expect(evento.fonte).toEqual(fonte);
  }
});

it('non estende ricorrenze mensili per tithi e scarta fonti non verificate o date invalide', () => {
  const calendario: VoceCalendario = { tipo_voce: 'calendario', id: 'prova', stato: 'VERIFICATA', fonte,
    ricorrenze_mensili: [{ giorno_lunare: 8, nome: 'Ricorrenza di prova' }],
    voci: [{ id: 'non-data', nome: 'Da fornire', tipo: 'ngalso', data: 'CONTENUTO_DA_FORNIRE' }, { id: 'impossibile', nome: 'Impossibile', tipo: 'ngalso', data: '2026-11-31' }]
  };
  const nonVerificato: VoceCalendario = { ...calendario, id: 'non-verificato', stato: 'DA_VERIFICARE', voci: [{ id: 'data', nome: 'Non verificata', tipo: 'ngalso', data: '2026-11-07' }] };
  expect(eventiCalendario(novembre, [calendario, nonVerificato]).some(e => e.id.startsWith('kb:'))).toBe(false);
});

it('rilegge i filtri canonici, compresa una selezione vuota', async () => {
  expect(await leggiFiltriCalendario()).toEqual(SISTEMI_CALENDARIO.map(s => s.id));
  await salvaFiltriCalendario(['vedico', 'astronomia', 'astronomia']);
  expect(await leggiFiltriCalendario()).toEqual(['astronomia', 'vedico']);
  await salvaFiltriCalendario([]);
  expect(await leggiFiltriCalendario()).toEqual([]);
});

describe('migrazione dei filtri salvati', () => {
  const scriviRiga = async (valore: string) => {
    const db = await connessioneCiclo();
    await db.execAsync(SCHEMA_CALENDARIO);
    await db.runAsync('INSERT INTO preferenze_calendario (id, sistemi) VALUES (1, ?)', [valore]);
  };
  const nuovi = ['tibetano_phugpa', 'ayurveda', 'cinese', 'occidentale', 'vedico'];

  it('un vecchio elenco di sistemi attivi accende i sistemi nuovi e lascia spenti quelli spenti allora', async () => {
    // Formato precedente: elenco dei soli sistemi attivi; NgalSo era stato spento.
    await scriviRiga(JSON.stringify(['astronomia', 'ricorrenze_indiane']));
    const attivi = await leggiFiltriCalendario();
    expect(attivi).not.toContain('tibetano_ngalso');
    for (const id of ['astronomia', 'ricorrenze_indiane', ...nuovi]) expect(attivi).toContain(id);
  });

  it('un sistema spento esplicitamente dopo la migrazione resta spento, uno aggiunto in futuro si accende', async () => {
    await scriviRiga(JSON.stringify(['astronomia', 'tibetano_ngalso', 'ricorrenze_indiane']));
    const attivi = await leggiFiltriCalendario();
    await salvaFiltriCalendario(attivi.filter(id => id !== 'cinese'));
    expect(await leggiFiltriCalendario()).not.toContain('cinese');
    expect(await leggiFiltriCalendario()).toContain('tibetano_phugpa');
    // Una riga salvata quando un sistema non esisteva ancora: quel sistema risulta attivo.
    const db = await connessioneCiclo();
    await db.runAsync('UPDATE preferenze_calendario SET sistemi = ? WHERE id = 1', [JSON.stringify({ attivi: ['astronomia'], visti: ['astronomia', 'cinese'] })]);
    const dopo = await leggiFiltriCalendario();
    expect(dopo).not.toContain('cinese');
    expect(dopo).toContain('tibetano_phugpa');
  });
});

it('ritrova il filtro spento riaprendo il calendario e dichiara la copertura mancante', async () => {
  await render(<CalendarioUnificato periodo={novembre} adesso={primoNovembre} />);
  const filtro = await screen.findByRole('checkbox', { name: 'Mostra Astronomia' });
  expect(filtro).toBeChecked();
  await fireEvent.press(filtro);
  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Mostra Astronomia' })).not.toBeChecked());
  expect(screen.queryByText("7 novembre · Metà dell'autunno")).toBeNull();
  expect(screen.getByText(/Ayurveda · Sei ṛtu secondo lo schema civile di Kerstin Rosenberg/)).toBeOnTheScreen();
  // Spenti anche i sistemi calcolati, nessuna voce resta visibile.
  for (const nome of ['Calendario vedico', 'Ayurveda', 'Termini solari cinesi', 'Astrologia occidentale', 'Tibetano (Phugpa)']) {
    await fireEvent.press(screen.getByRole('checkbox', { name: `Mostra ${nome}` }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: `Mostra ${nome}` })).not.toBeChecked());
  }
  expect(screen.getByText(/Nessuna voce verificata disponibile/)).toBeOnTheScreen();
  await screen.unmount();
  await render(<CalendarioUnificato periodo={novembre} adesso={primoNovembre} />);
  expect(await screen.findByRole('checkbox', { name: 'Mostra Astronomia' })).not.toBeChecked();
  expect(screen.queryByText(/7 novembre · Metà dell.autunno/)).toBeNull();
});

it('il dettaglio apre la fonte del calcolo e segnala un errore di apertura senza cambiare evento', async () => {
  const apri = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('non disponibile')).mockResolvedValueOnce(undefined);
  try {
    await render(<CalendarioUnificato periodo={novembre} adesso={primoNovembre} />);
    await fireEvent.press(await screen.findByText("7 novembre · Metà dell'autunno"));
    await fireEvent.press(screen.getByRole('link', { name: 'Apri fonte dell’evento' }));
    await screen.findByText('La fonte non si è aperta. Puoi riprovare.');
    await fireEvent.press(screen.getByRole('link', { name: 'Apri fonte dell’evento' }));
    expect(apri).toHaveBeenLastCalledWith('https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md');
    expect(screen.getByTestId('dettaglio-calendario')).toBeOnTheScreen();
  } finally { apri.mockRestore(); }
});

describe('astrologia occidentale e termini solari cinesi', () => {
  it('a novembre 2026 registra l’ingresso in Sagittario e due termini solari, con fonte del significato', () => {
    const eventi = eventiCalendario(novembre, [], 'Europe/Rome');
    const sagittario = eventi.find(e => e.sistema === 'occidentale')!;
    expect(sagittario).toMatchObject({ nome: 'Il Sole entra in Sagittario', data: '2026-11-22', fuso: 'Europe/Rome' });
    expect(sagittario.fonteSignificato?.url).toMatch(/^https:\/\//);
    expect(sagittario.convenzione).toContain('tropicale');
    const termini = eventi.filter(e => e.sistema === 'cinese');
    expect(termini.map(e => [e.data, e.nome])).toEqual([['2026-11-07', 'Lìdōng · Inizio dell’inverno'], ['2026-11-22', 'Xiǎoxuě · Neve leggera']]);
    expect(termini[0].fonteSignificato?.url).toBe('https://www.hko.gov.hk/en/gts/time/24solarterms.htm');
    expect(termini[0].descrizione).toContain('non descrivono con certezza il clima');
    for (const e of [sagittario, ...termini]) expect(e.descrizione).not.toMatch(/CONTENUTO_DA_FORNIRE/);
  });

  it('un passaggio vicino alla mezzanotte segue il giorno del fuso scelto', () => {
    const ottobre = { da: new Date(2024, 9, 1), a: new Date(2024, 10, 1) };
    const roma = eventiCalendario(ottobre, [], 'Europe/Rome').find(e => e.nome === 'Il Sole entra in Scorpione')!;
    const utc = eventiCalendario(ottobre, [], 'UTC').find(e => e.nome === 'Il Sole entra in Scorpione')!;
    expect(roma.data).toBe('2024-10-23');
    expect(utc.data).toBe('2024-10-22');
    expect(roma.id).toBe(utc.id);
  });
});

describe('luogo nel calendario', () => {
  const novembre2024 = { da: new Date(2024, 10, 1), a: new Date(2024, 11, 1) };

  it('usa il fuso del luogo salvato e mostra il termine solare con la fonte del significato', async () => {
    await salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    await render(<CalendarioUnificato periodo={novembre2024} adesso={primoNovembre} />);
    expect(await screen.findByText(/Hong Kong · Asia\/Hong_Kong/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('7 novembre · Lìdōng · Inizio dell’inverno'));
    expect(screen.getByText('Fonte del significato')).toBeOnTheScreen();
    expect(screen.getByText('Hong Kong Observatory, «The 24 Solar Terms»')).toBeOnTheScreen();
  });

  it('a Milano lo stesso termine cade il 6 novembre e il suo filtro lo nasconde', async () => {
    await render(<CalendarioUnificato periodo={novembre2024} adesso={primoNovembre} />);
    expect(await screen.findByText(/Milano · Europe\/Rome/)).toBeOnTheScreen();
    expect(screen.getByText('6 novembre · Lìdōng · Inizio dell’inverno')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mostra Termini solari cinesi' }));
    await waitFor(() => expect(screen.queryByText('6 novembre · Lìdōng · Inizio dell’inverno')).toBeNull());
    expect(screen.getByText('21 novembre · Il Sole entra in Sagittario')).toBeOnTheScreen();
  });
});

// ── Calendario vedico e ṛtu (slice 10 e 12) ──
describe('calendario vedico e ṛtu', () => {
  const gennaio2026 = { da: new Date(2026, 0, 1), a: new Date(2026, 1, 1) };
  const milano = { nome: 'Milano', latitudine: 45.4642, longitudine: 9.19, fuso: 'Europe/Rome' };

  it('usa lo schema civile di Rosenberg scelto per Ayurveda, con fonte e convenzione distinte dai saṅkrānti', () => {
    const [rtu] = eventiCalendario(gennaio2026, [], 'Europe/Rome', milano).filter(e => e.sistema === 'ayurveda');
    expect(rtu).toMatchObject({ nome: 'Śiśira · schema Rosenberg', data: '2025-12-22', finoAl: '2026-02-21' });
    expect(rtu.fonte.url).toBe('https://ayurveda-akademie.org/wissen/ayurveda/ayurveda-ernaehrung/ayurveda-artikel/mit-ayurveda-fit-durch-den-winter');
    expect(rtu.convenzione).toMatch(/date civili fisse/);
    expect(rtu.convenzione).toMatch(/Kerstin Rosenberg/);
    expect(rtu.descrizione).toMatch(/tardo inverno/i);
    expect(rtu.descrizione).toMatch(/clima locale/);
    expect(rtu.istanteUtc).toBeUndefined();
  });

  it('il Makara saṅkrānti conserva l’istante e prende il giorno civile dal fuso del luogo', () => {
    const delhi = { nome: 'Nuova Delhi', latitudine: 28.6356, longitudine: 77.2244, fuso: 'Asia/Kolkata' };
    const aMilano = eventiCalendario(gennaio2026, [], 'Europe/Rome', milano).find(e => e.nome === 'Makara saṅkrānti')!;
    const aDelhi = eventiCalendario(gennaio2026, [], 'Europe/Rome', delhi).find(e => e.nome === 'Makara saṅkrānti')!;
    expect(aMilano.sistema).toBe('vedico');
    expect(aMilano.istanteUtc).toBe(aDelhi.istanteUtc);
    expect(aMilano.fuso).toBe('Europe/Rome');
    expect(aMilano.data).toBe(dataNelFuso(new Date(aMilano.istanteUtc!), 'Europe/Rome'));
    expect(aDelhi.data).toBe(dataNelFuso(new Date(aDelhi.istanteUtc!), 'Asia/Kolkata'));
    expect(aMilano.convenzione).toMatch(/Lahiri/);
    expect(aMilano.convenzione).toMatch(/Milano/);
    expect(aMilano.convenzione).toMatch(/giorno di osservanza.*non è dedotto/);
  });

  it('il luogo predefinito è Milano', () => {
    const evento = eventiCalendario(gennaio2026, [], 'Australia/Sydney').find(e => e.nome === 'Makara saṅkrānti')!;
    expect(evento.fuso).toBe('Europe/Rome');
  });

  it('pūrṇimā e amāvasyā sono intervalli di tithi con inizio e fine, senza data di osservanza', () => {
    const vedici = eventiCalendario({ da: new Date(2025, 10, 1), a: new Date(2025, 11, 1) }, [], 'Europe/Rome', milano).filter(e => e.sistema === 'vedico');
    const purnima = vedici.find(e => e.nome.startsWith('Pūrṇimā'))!;
    expect(Math.abs(Date.parse(purnima.istanteUtc!) - Date.parse('2025-11-04T17:06:00Z'))).toBeLessThan(3 * 60000);
    expect(purnima.data).toBe('2025-11-04');
    expect(purnima.finoAl).toBe('2025-11-05');
    expect(purnima.convenzione).toMatch(/elongazione \/ 12°/);
    expect(vedici.filter(e => e.nome.startsWith('Amāvasyā'))).toHaveLength(1);
    expect(vedici.some(e => /ekād/i.test(e.nome))).toBe(false);
  });

  it('i periodi civili di Rosenberg già iniziati e il successivo compaiono nel mese', () => {
    const febbraio = eventiCalendario({ da: new Date(2026, 1, 1), a: new Date(2026, 2, 1) }, [], 'Europe/Rome', milano).filter(e => e.sistema === 'ayurveda');
    expect(febbraio.map(e => e.nome)).toEqual(['Śiśira · schema Rosenberg', 'Vasanta · schema Rosenberg']);
    expect(febbraio[0].data).toBe('2025-12-22');
    expect(febbraio[0].finoAl).toBe('2026-02-21');
    expect(febbraio[1].data).toBe('2026-02-22');
    expect(febbraio[1].finoAl).toBe('2026-04-21');
    expect(febbraio[0].convenzione).toMatch(/Kerstin Rosenberg/);
    expect(febbraio[0].fonte.url).toBe('https://ayurveda-akademie.org/wissen/ayurveda/ayurveda-ernaehrung/ayurveda-artikel/mit-ayurveda-fit-durch-den-winter');
  });

  it('il filtro del calendario vedico nasconde saṅkrānti e tithi', async () => {
    await render(<CalendarioUnificato periodo={gennaio2026} adesso={primoNovembre} />);
    expect(await screen.findByText(/· Makara saṅkrānti$/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mostra Calendario vedico' }));
    await waitFor(() => expect(screen.queryByText(/· Makara saṅkrānti$/)).toBeNull());
    expect(screen.getByText(/· Śiśira · schema Rosenberg$/)).toBeOnTheScreen();
  });

  it('il saṅkrānti segue il luogo salvato nelle Impostazioni', async () => {
    await salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    await render(<CalendarioUnificato periodo={gennaio2026} adesso={primoNovembre} />);
    await fireEvent.press(await screen.findByText(/· Makara saṅkrānti$/));
    expect(screen.getByText(/Giorno civile a Hong Kong \(Asia\/Hong_Kong\)/)).toBeOnTheScreen();
  });
});

// ── Calendario tibetano Phugpa (slice 08) ──
describe('calendario tibetano Phugpa', () => {
  it('a novembre 2026 registra Lhabab Düchen il 1° novembre con le date civili del calendario, senza fuso', () => {
    // Data pubblicata: Tibetan Nuns Project 2026 e kunpen.ngalso.org (1 novembre 2026).
    const eventi = eventiCalendario(novembre, [], 'Asia/Tokyo').filter(e => e.sistema === 'tibetano_phugpa');
    const lhabab = eventi.find(e => e.nome === 'Lhabab Düchen')!;
    expect(lhabab).toMatchObject({ data: '2026-11-01', stato: 'VERIFICATA' });
    expect(lhabab.istanteUtc).toBeUndefined();
    expect(lhabab.fuso).toBeUndefined();
    expect(lhabab.fonte.url).toBe('https://www2.math.uu.se/~svantejs/papers/calendars/tibet.pdf');
    expect(lhabab.fonteSignificato?.url).toMatch(/^https:\/\//);
    expect(lhabab.convenzione).toMatch(/9° mese, giorno 22/);
    expect(eventiCalendario(novembre, [], 'Europe/Rome').filter(e => e.sistema === 'tibetano_phugpa')).toEqual(eventi);
    expect(eventi.filter(e => e.nome === 'Giorno di Guru Rinpoche').length).toBeGreaterThanOrEqual(1);
  });

  it('un giorno doppio dichiara la convenzione del primo dei due', () => {
    // 19 novembre 2025: primo dei due giorni 30 del 9° mese; Janson (Osservazione 14) lo indica come data sensibile al calcolo.
    const eventi = eventiCalendario({ da: new Date(2025, 10, 1), a: new Date(2025, 11, 1) }, [], 'Europe/Rome');
    const lunaNuova = eventi.find(e => e.sistema === 'tibetano_phugpa' && e.nome === 'Giorno di luna nuova')!;
    expect(lunaNuova.data).toBe('2025-11-19');
    expect(lunaNuova.convenzione).toMatch(/giorno doppio.*primo dei due/i);
  });

  it('dichiara la copertura Phugpa e tiene NgalSo separato', () => {
    const phugpa = SISTEMI_CALENDARIO.find(s => s.id === 'tibetano_phugpa')!;
    expect(phugpa.nome).toBe('Tibetano (Phugpa)');
    expect(phugpa.copertura).toMatch(/1927.*2046/);
    expect(SISTEMI_CALENDARIO.find(s => s.id === 'tibetano_ngalso')!.copertura).not.toMatch(/Phugpa/);
    expect(eventiCalendario({ da: new Date(2050, 0, 1), a: new Date(2050, 1, 1) }, []).some(e => e.sistema === 'tibetano_phugpa')).toBe(false);
  });

  it('il filtro Tibetano (Phugpa) nasconde le sue ricorrenze', async () => {
    await render(<CalendarioUnificato periodo={novembre} adesso={primoNovembre} />);
    expect(await screen.findByText('1 novembre · Lhabab Düchen')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mostra Tibetano (Phugpa)' }));
    await waitFor(() => expect(screen.queryByText('1 novembre · Lhabab Düchen')).toBeNull());
  });
});

// ── Il calendario parte dal presente ──
describe('calendario dal presente', () => {
  const dueNovembre = new Date(2026, 10, 2, 9);
  const testiEventi = () => screen.getAllByText(/^\d+ \w+ · /).map(t => String(t.props.children));

  it('nel mese corrente parte da oggi e tiene in fondo gli eventi passati, che un tocco mostra e un altro nasconde', async () => {
    await render(<CalendarioUnificato periodo={novembre} adesso={dueNovembre} />);
    const comando = await screen.findByRole('button', { name: 'Eventi passati' });
    expect(comando).not.toBeExpanded();
    expect(screen.queryByText('1 novembre · Lhabab Düchen')).toBeNull();
    expect(testiEventi().some(t => t.startsWith('1 novembre'))).toBe(false);
    expect(screen.getByText("7 novembre · Metà dell'autunno")).toBeOnTheScreen();
    await fireEvent.press(comando);
    expect(screen.getByRole('button', { name: 'Eventi passati' })).toBeExpanded();
    // I passati compaiono in fondo, dopo gli eventi correnti.
    const testi = testiEventi();
    expect(testi.indexOf('1 novembre · Lhabab Düchen')).toBeGreaterThan(testi.indexOf("7 novembre · Metà dell'autunno"));
    await fireEvent.press(screen.getByRole('button', { name: 'Eventi passati' }));
    expect(screen.queryByText('1 novembre · Lhabab Düchen')).toBeNull();
  });

  it('i filtri valgono anche per gli eventi passati', async () => {
    await render(<CalendarioUnificato periodo={novembre} adesso={dueNovembre} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Eventi passati' }));
    expect(screen.getByText('1 novembre · Lhabab Düchen')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mostra Tibetano (Phugpa)' }));
    await waitFor(() => expect(screen.queryByText('1 novembre · Lhabab Düchen')).toBeNull());
  });

  it('un mese passato si vede completo, senza il comando', async () => {
    await render(<CalendarioUnificato periodo={{ da: new Date(2026, 9, 1), a: new Date(2026, 10, 1) }} adesso={dueNovembre} />);
    expect((await screen.findAllByText(/^\d+ ottobre · /)).length).toBeGreaterThan(3);
    expect(screen.queryByRole('button', { name: 'Eventi passati' })).toBeNull();
  });

  it('un nuovo adesso sposta il confine del mese corrente', async () => {
    await render(<CalendarioUnificato periodo={novembre} adesso={primoNovembre} />);
    expect(await screen.findByText('1 novembre · Lhabab Düchen')).toBeOnTheScreen();
    await screen.rerender(<CalendarioUnificato periodo={novembre} adesso={dueNovembre} />);
    await waitFor(() => expect(screen.queryByText('1 novembre · Lhabab Düchen')).toBeNull());
  });
});
