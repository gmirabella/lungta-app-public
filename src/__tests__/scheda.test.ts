import type { Scheda } from '../lib/archivio';
import type { Preset } from '../lib/preset';
import { avvioScheda, fonteScheda, presetGiaSalvato, sezioniScheda, testataScheda } from '../lib/scheda';

// Voci di prova già verificate: la knowledge base reale è ancora tutta da verificare.
const voce = (campi: Partial<Scheda> = {}): Scheda => ({
  id: 'prova', nome: 'Pratica di prova', tipo_voce: 'pratica', tipo: 'pranayama', tradizione: 'yoga', stato: 'verificato',
  richiedeIniziazione: false, irata: false, ...campi
});

describe('sezioni della scheda', () => {
  it('istruzioni e passi diventano sezioni con titoli leggibili, nell\'ordine della pratica', () => {
    const s = sezioniScheda(voce({ istruzioni: 'Seduta, schiena dritta.', passi: [{ nome: 'Primo movimento' }, { nome: 'Secondo movimento', nota: 'lento' }] }));
    expect(s).toEqual([
      { titolo: 'Come si pratica', stile: 'testo', righe: ['Seduta, schiena dritta.'] },
      { titolo: 'I passi', stile: 'passi', righe: ['Primo movimento', 'Secondo movimento · lento'] }
    ]);
  });

  it('il mantra, stringa o oggetto, ha la sua sezione con pronuncia e traduzione quando ci sono', () => {
    expect(sezioniScheda(voce({ mantra: 'OM PROVA SOHA' }))).toEqual([{ titolo: 'Il mantra', stile: 'mantra', righe: ['OM PROVA SOHA'] }]);
    expect(sezioniScheda(voce({ mantra: { testo: 'OM PROVA', pronuncia: 'om prova', traduzione: 'CONTENUTO_DA_FORNIRE' } }))).toEqual([
      { titolo: 'Il mantra', stile: 'mantra', righe: ['OM PROVA'], note: ['Pronuncia: om prova'] }
    ]);
  });

  it('i mantra NgalSo e la variante per il guru restano nella sezione del mantra', () => {
    expect(sezioniScheda(voce({ mantra: { testo: 'OM UNO', mantri_ngalso: ['OM DUE', 'OM TRE'], variante_per_il_guru: 'OM GURU' } }))).toEqual([
      { titolo: 'Il mantra', stile: 'mantra', righe: ['OM UNO', 'OM DUE', 'OM TRE'], note: ['Variante per il guru: OM GURU'] }
    ]);
  });

  it('la fonte delle precauzioni accompagna le controindicazioni', () => {
    expect(sezioniScheda(voce({ daEvitareIn: ['stomaco_pieno'], fonte_sicurezza: { testo: 'Un ente', dettaglio: 'scheda 2024', url: 'https://example.org' } }))).toEqual([
      { titolo: 'Quando è meglio evitarla', stile: 'testo', righe: ['a stomaco pieno'], note: ['Fonte delle precauzioni: Un ente · scheda 2024'] }
    ]);
  });

  it('qualità, scopo e attività dicono a cosa è rivolta la pratica', () => {
    const s = sezioniScheda(voce({ tipo_voce: 'divinita', qualita: 'Lunga vita', scopo_secondo_il_testo: 'Secondo il testo', attivita: ['pacificare', 'accrescere'] }));
    expect(s).toEqual([{ titolo: 'A cosa è rivolta', stile: 'testo', righe: ['Lunga vita', 'Secondo il testo', 'Attività: pacificare, accrescere'] }]);
  });

  it('le controindicazioni compaiono in parole; se mancano lo dice, se sono vuote non c\'è la sezione', () => {
    expect(sezioniScheda(voce({ daEvitareIn: ['mestruazione', 'stomaco_pieno', 'ignota'] }))).toEqual([
      { titolo: 'Quando è meglio evitarla', stile: 'testo', righe: ['durante la mestruazione', 'a stomaco pieno', 'ignota'] }
    ]);
    expect(sezioniScheda(voce({ daEvitareIn: 'CONTENUTO_DA_FORNIRE' }))).toEqual([
      { titolo: 'Quando è meglio evitarla', stile: 'testo', righe: ['Le precauzioni non sono ancora disponibili.'] }
    ]);
    expect(sezioniScheda(voce({ daEvitareIn: [] }))).toEqual([]);
  });

  it('i contenuti ancora da fornire non compaiono come testo', () => {
    expect(sezioniScheda(voce({ istruzioni: 'CONTENUTO_DA_FORNIRE', iconografia: 'CONTENUTO_DA_FORNIRE', mantra: { testo: 'CONTENUTO_DA_FORNIRE' } }))).toEqual([]);
  });

  it('le altre note della fonte restano in una sezione a parte', () => {
    expect(sezioniScheda(voce({ significato_del_nome: 'La bella', periodo_dell_anno: 'Autunno' }))).toEqual([
      { titolo: 'Dalla tradizione', stile: 'testo', righe: ['Significato del nome: La bella', 'Periodo dell\'anno: Autunno'] }
    ]);
  });
});

describe('testata della scheda', () => {
  it('ha tradizione in parole, altri nomi, famiglia e durata', () => {
    expect(testataScheda(voce({ tradizione: 'gelug_ngalso', nomiAlternativi: ['Uno', 'Due'], famiglia: 'tara', durataMin: 10, durataMax: 20 }))).toEqual({
      tradizione: 'Gelug NgalSo', altriNomi: 'Uno · Due', famiglia: 'tara', nomeFamiglia: 'Tara', durata: '10–20 minuti', minuti: 10, avvisi: []
    });
  });

  it('una durata unica si legge come tale; una durata ignota non compare', () => {
    expect(testataScheda(voce({ durataMin: 12, durataMax: 12 })).durata).toBe('12 minuti');
    expect(testataScheda(voce({ durataMin: 'CONTENUTO_DA_FORNIRE', durataMax: 'CONTENUTO_DA_FORNIRE' }))).toMatchObject({ durata: null, minuti: null });
  });

  it('una pratica propria si presenta come tale, con il suo tipo', () => {
    expect(testataScheda(voce({ tradizione: 'personale', tipo: 'pranayama', famiglia: 'respiro', fonte: 'Pratica propria' })).tradizione).toBe('Pratica propria · Prāṇāyāma');
  });

  it('segnala quando la pratica richiede una trasmissione', () => {
    expect(testataScheda(voce({ richiedeTrasmissione: true })).avvisi).toEqual(['Questa pratica richiede una trasmissione.']);
    expect(testataScheda(voce({ richiedeTrasmissione: 'CONTENUTO_DA_FORNIRE' })).avvisi).toEqual(['Non è ancora indicato se questa pratica richiede una trasmissione.']);
  });
});

describe('fonte della scheda', () => {
  it('unisce testo e dettaglio, e tiene a parte il link web', () => {
    expect(fonteScheda(voce({ fonte: { testo: 'Un libro', dettaglio: 'p. 5', url: 'https://example.org/libro' } }))).toEqual({ testo: 'Un libro · p. 5', url: 'https://example.org/libro' });
    expect(fonteScheda(voce({ fonte: 'Pratica propria' }))).toEqual({ testo: 'Pratica propria', url: null });
    expect(fonteScheda(voce({ fonte: { testo: 'CONTENUTO_DA_FORNIRE' } }))).toEqual({ testo: 'Fonte non ancora disponibile.', url: null });
  });
});

describe('avvio del timer dalla scheda', () => {
  it('dice con quanti minuti si apre il timer e che si parte da Inizio', () => {
    expect(avvioScheda(voce({ durataMin: 20 }))).toEqual({
      azione: 'Timer di 20 minuti',
      spiegazione: 'Si apre il timer con questa pratica e 20 minuti già impostati. Il tempo parte da Inizio, e la durata resta modificabile.'
    });
    expect(avvioScheda(voce())).toEqual({
      azione: 'Timer della pratica',
      spiegazione: 'Si apre il timer con questa pratica. La durata si sceglie lì, e il tempo parte da Inizio.'
    });
  });

  it('riusa il preset già salvato per la stessa pratica e la stessa durata', () => {
    const esistenti: Preset[] = [
      { id: 'a', nome: 'Altro', praticaId: 'prova', durataSec: 600, campana: true },
      { id: 'b', nome: 'Pratica di prova', praticaId: 'prova', durataSec: 1200, campana: true }
    ];
    expect(presetGiaSalvato({ nome: 'Pratica di prova', praticaId: 'prova', durataSec: 1200, campana: true }, esistenti)?.id).toBe('b');
    expect(presetGiaSalvato({ nome: 'Pratica di prova', praticaId: 'prova', durataSec: 900, campana: true }, esistenti)).toBeUndefined();
  });

  it('riusa solo un preset con la campana e con il nome proposto dalla scheda', () => {
    const dati = { nome: 'Pratica di prova', praticaId: 'prova', durataSec: 1200, campana: true };
    expect(presetGiaSalvato(dati, [{ id: 'muto', ...dati, campana: false }, { id: 'rinominato', ...dati, nome: 'Il mio respiro' }])).toBeUndefined();
    expect(presetGiaSalvato(dati, [{ id: 'muto', ...dati, campana: false }, { id: 'uguale', ...dati }])?.id).toBe('uguale');
  });

  it('riusa solo preset di solo timer: niente media, video, dirette o link', () => {
    const dati = { nome: 'Autoguarigione', praticaId: 'autoguarigione-ngalso-ii', durataSec: 900, campana: true };
    const conMedia: Preset[] = [
      { id: 'video', ...dati, mediaId: 'CONTENUTO_DA_FORNIRE', modalita: 'video' },
      { id: 'media', ...dati, mediaId: 'audio-1' },
      { id: 'diretta', ...dati, modalita: 'diretta' },
      { id: 'youtube', ...dati, link: 'https://www.youtube.com/watch?v=x' }
    ];
    expect(presetGiaSalvato(dati, conMedia)).toBeUndefined();
    expect(presetGiaSalvato(dati, [...conMedia, { id: 'timer', ...dati, modalita: 'timer' }])?.id).toBe('timer');
  });
});
