import { DatiDelGiorno, etichetteApprovate, oggiDellaRichiesta, periodoDellaRichiesta, preparaRichiesta, segmentiConsiglio, VoceKb } from '../lib/consiglio';

// Voci di prova con nomi fittizi: nessun contenuto della knowledge base viene inventato.
function voce(over: Partial<VoceKb> = {}): VoceKb {
  return {
    tipo_voce: 'pratica',
    id: 'alfa',
    nome: 'Alfa',
    tradizione: 'yoga',
    tipo: 'pranayama',
    stato: 'verificato',
    focus: ['mente'],
    durataMin: 5,
    durataMax: 10,
    daEvitareIn: [],
    richiedeTrasmissione: false,
    richiedeIniziazione: false,
    irata: false,
    fonte: { testo: 'Fonte di prova', dettaglio: 'p. 1' },
    ...over
  };
}

function dati(over: Partial<DatiDelGiorno> = {}): DatiDelGiorno {
  return {
    adesso: new Date('2026-10-29T09:00:00'),
    luna: { fase: 'calante', giornoLunare: 19 },
    giornoSpeciale: null,
    navaratri: false,
    puntoSolare: { prossimo: 'intermedio_autunno', traGiorni: 9 },
    faseCiclo: 'luteale',
    qualitaCiclo: 'qualità di prova',
    tradizioniAttive: ['yoga', 'gelug_ngalso'],
    cercandoAttivamente: false,
    sessioni: [],
    allenamenti: { muay_thai: 0, sparring: 0 },
    allenamentiRecenti: 0,
    semina: null,
    squilibri: [],
    ...over
  };
}

describe('etichetteApprovate', () => {
  it('mostra solo gli stati e le zone verificati della knowledge base', () => {
    const voci = [
      voce({ tipo_voce: 'etichetta_stato', id: 'stato-a', nome: 'Stato A' }),
      voce({ tipo_voce: 'etichetta_stato', id: 'stato-b', nome: 'Stato B', stato: 'DA_VERIFICARE' }),
      voce({ tipo_voce: 'etichetta_zona', id: 'zona-a', nome: 'Zona A' }),
      voce({ tipo_voce: 'etichetta_zona', id: 'zona-b', nome: 'CONTENUTO_DA_FORNIRE' }),
      voce()
    ];
    expect(etichetteApprovate(voci)).toEqual({
      stati: [{ id: 'stato-a', nome: 'Stato A' }],
      zone: [{ id: 'zona-a', nome: 'Zona A' }]
    });
  });

  it('senza etichette approvate restituisce righe vuote', () => {
    expect(etichetteApprovate([voce({ tipo_voce: 'etichetta_stato', stato: 'DA_VERIFICARE' })])).toEqual({ stati: [], zone: [] });
  });
});

describe('preparaRichiesta', () => {
  it('senza candidate non prepara nessuna richiesta', () => {
    expect(preparaRichiesta([voce({ stato: 'DA_VERIFICARE' })], dati(), {})).toBeNull();
  });

  it('invia le candidate filtrate e ordinate, con fonte in forma di testo', () => {
    const voci = [
      voce({ id: 'alfa', nome: 'Alfa' }),
      voce({ id: 'beta', nome: 'Beta', momentiPropizi: [{ tipo: 'giorno_lunare', valori: [19] }] }),
      voce({ id: 'gamma', nome: 'Gamma', tradizione: 'jung' }),
      voce({ id: 'delta', nome: 'Delta', fonte: { testo: 'CONTENUTO_DA_FORNIRE' }, durataMin: 'CONTENUTO_DA_FORNIRE' as unknown as number })
    ];
    const r = preparaRichiesta(voci, dati(), {})!;
    expect(r.candidati.map(c => c.id)).toEqual(['beta', 'alfa', 'delta']);
    expect(r.candidati[0]).toEqual({
      id: 'beta', nome: 'Beta', tradizione: 'yoga', tipo: 'pranayama', durataMin: 5, durataMax: 10, punteggio: 3, fonte: 'Fonte di prova, p. 1'
    });
    expect(r.candidati[2]).toEqual({ id: 'delta', nome: 'Delta', tradizione: 'yoga', tipo: 'pranayama', durataMax: 10, punteggio: 0, fonte: '' });
  });

  it('descrive il giorno con luna, giorno speciale, punto solare e qualità del ciclo', () => {
    const r = preparaRichiesta([voce()], dati({ giornoSpeciale: 'Giorno di prova', navaratri: true }), {})!;
    expect(r.tipo).toBe('giornaliero');
    expect(r.oggi).toEqual({
      data: '2026-10-29',
      ora: 'mattina',
      luna: { fase: 'calante', giornoLunare: 19 },
      giornoSpeciale: 'Giorno di prova',
      puntoSolare: { prossimo: 'intermedio_autunno', traGiorni: 9 },
      qualitaCiclo: 'qualità di prova',
      navaratri: true
    });
    expect(r.richiesta).toBeUndefined();
  });

  it('non manda mai il nome della fase del ciclo, ma la usa nel filtro', () => {
    const voci = [voce({ id: 'alfa' }), voce({ id: 'beta', daEvitareIn: ['mestruazione'] })];
    const r = preparaRichiesta(voci, dati({ faseCiclo: 'mestruale', qualitaCiclo: null }), {})!;
    expect(r.candidati.map(c => c.id)).toEqual(['alfa']);
    expect(JSON.stringify(r)).not.toMatch(/mestrual|follicolar|ovulator|luteal/);
  });

  it('con un\'etichetta toccata manda il suo nome e alza le pratiche collegate con fonte', () => {
    const voci = [voce({ id: 'alfa' }), voce({ id: 'beta', stati: ['stato-a'] }), voce({ id: 'gamma', zone: ['zona-a'] })];
    const r = preparaRichiesta(voci, dati(), { stato: { id: 'stato-a', nome: 'Stato A' } })!;
    expect(r.richiesta).toEqual({ stato: 'Stato A' });
    expect(r.candidati[0].id).toBe('beta');

    const z = preparaRichiesta(voci, dati(), { zona: { id: 'zona-a', nome: 'Zona A' } })!;
    expect(z.richiesta).toEqual({ zona: 'Zona A' });
    expect(z.candidati[0].id).toBe('gamma');
  });

  it('la sera esclude le pratiche da evitare la sera', () => {
    const voci = [voce({ id: 'alfa' }), voce({ id: 'beta', daEvitareIn: ['sera'] })];
    const r = preparaRichiesta(voci, dati({ adesso: new Date('2026-10-29T20:00:00') }), {})!;
    expect(r.oggi.ora).toBe('sera');
    expect(r.candidati.map(c => c.id)).toEqual(['alfa']);
  });

  it('il giorno 15 è luna piena e il giorno 30 luna nuova per i momenti propizi', () => {
    const voci = [voce({ id: 'alfa' }), voce({ id: 'beta', momentiPropizi: [{ tipo: 'fase_lunare', valore: 'piena' }] })];
    const r = preparaRichiesta(voci, dati({ luna: { fase: 'crescente', giornoLunare: 15 } }), {})!;
    expect(r.candidati[0].id).toBe('beta');
  });

  it('riassume minuti per tipo e allenamenti degli ultimi 7 giorni e bilancia corpo e mente', () => {
    const voci = [voce({ id: 'alfa', focus: ['mente'] }), voce({ id: 'beta', focus: ['corpo'], tipo: 'esercizio_corpo' })];
    const r = preparaRichiesta(voci, dati({
      sessioni: [{ praticaId: 'alfa', tipo: 'pranayama', durataEffettivaSec: 1200 }, { tipo: 'meditazione', durataEffettivaSec: 600 }],
      allenamenti: { muay_thai: 2, sparring: 1 }
    }), {})!;
    expect(r.periodo).toEqual({ squilibri: [], minutiPerTipo: { pranayama: 20, meditazione: 10 }, allenamenti: { muay_thai: 2, sparring: 1 } });
    expect(r.candidati[0].id).toBe('beta');
  });

  it('manda tema, testo e piano dell\'ultima semina, senza il mese passato, e alza le pratiche del tema', () => {
    const voci = [voce({ id: 'alfa' }), voce({ id: 'beta', temi: ['radicamento'] })];
    const r = preparaRichiesta(voci, dati({
      semina: { mesePassato: 'agitato', tema: 'radicamento', testo: 'Un testo.', piano: 'quando x, allora y' }
    }), {})!;
    expect(r.periodo.semina).toEqual({ tema: 'radicamento', testo: 'Un testo.', piano: 'quando x, allora y' });
    expect(JSON.stringify(r)).not.toContain('agitato');
    expect(r.candidati[0].id).toBe('beta');
  });

  it('il tema del corso di yoga scritto dall\'utente entra nel periodo, se c\'è', () => {
    const d = dati({ temaCorsoYoga: 'Tema di prova del corso' });
    expect(preparaRichiesta([voce()], d, {})!.periodo.temaCorsoYoga).toBe('Tema di prova del corso');
    expect(periodoDellaRichiesta(d).temaCorsoYoga).toBe('Tema di prova del corso');
    expect(preparaRichiesta([voce()], dati({ temaCorsoYoga: '  ' }), {})!.periodo).not.toHaveProperty('temaCorsoYoga');
    expect(preparaRichiesta([voce()], dati(), {})!.periodo).not.toHaveProperty('temaCorsoYoga');
  });

  it('una semina con il solo mese passato non entra nella richiesta', () => {
    const r = preparaRichiesta([voce()], dati({ semina: { mesePassato: 'calmo' } }), {})!;
    expect(r.periodo.semina).toBeUndefined();
  });

  describe('squilibri del giorno 8', () => {
    const rimedio = (id: string, over: Partial<VoceKb> = {}) =>
      voce({ tipo_voce: 'rimedio', id, nome: id, tradizione: 'ayurveda', tipo: 'tisana', focus: undefined, ...over });
    const tradizioni = { tradizioniAttive: ['yoga', 'ayurveda'] };

    it('dopo le risposte i rimedi per lo squilibrio indicato salgono e lo squilibrio va nella richiesta', () => {
      const voci = [voce({ id: 'alfa' }), rimedio('rimedio-a', { squilibri: ['pitta'] }), rimedio('rimedio-b', { squilibri: ['vata'] })];
      const prima = preparaRichiesta(voci, dati(tradizioni), {})!;
      expect(prima.candidati[0].id).toBe('alfa');
      const dopo = preparaRichiesta(voci, dati({ ...tradizioni, squilibri: ['vata'] }), {})!;
      expect(dopo.candidati[0].id).toBe('rimedio-b');
      expect(dopo.periodo.squilibri).toEqual(['vata']);
    });

    it('con l\'interruttore attivo i rimedi controindicati in gravidanza restano esclusi anche se riequilibrano', () => {
      const voci = [
        voce({ id: 'alfa' }),
        rimedio('rimedio-a', { squilibri: ['vata'], daEvitareIn: ['gravidanza'] }),
        rimedio('rimedio-b', { squilibri: ['vata'], daEvitareIn: 'CONTENUTO_DA_FORNIRE' }),
        rimedio('rimedio-c', { squilibri: ['vata'] })
      ];
      const r = preparaRichiesta(voci, dati({ ...tradizioni, squilibri: ['vata'], cercandoAttivamente: true }), {})!;
      expect(r.candidati.map(c => c.id)).toEqual(['rimedio-c', 'alfa']);
    });
  });

  it('non contiene dati personali oltre a quelli del contratto', () => {
    const r = preparaRichiesta([voce()], dati(), {})!;
    expect(Object.keys(r).sort()).toEqual(['candidati', 'oggi', 'periodo', 'tipo']);
  });
});

describe('richieste senza candidate', () => {
  it('giorno e periodo sono gli stessi del consiglio', () => {
    const d = dati({ semina: { tema: 'radicamento', mesePassato: 'calmo' }, sessioni: [{ tipo: 'pranayama', durataEffettivaSec: 600 }] });
    const r = preparaRichiesta([voce()], d, {})!;
    expect(oggiDellaRichiesta(d)).toEqual(r.oggi);
    expect(periodoDellaRichiesta(d)).toEqual(r.periodo);
  });

  it('anche lo sguardo della luna piena riceve gli squilibri del giorno 8', () => {
    expect(periodoDellaRichiesta(dati({ squilibri: ['vata', 'pitta'] })).squilibri).toEqual(['vata', 'pitta']);
  });
});

describe('segmentiConsiglio', () => {
  const voci = [
    voce({ id: 'alfa', nome: 'Nāḍī alfa', nomiAlternativi: ['Alfa breve'] }),
    voce({ id: 'beta', nome: 'Beta' }),
    voce({ id: 'gamma', nome: 'Gamma' })
  ];

  it('rende link i nomi delle pratiche citate, anche in minuscolo o con un nome alternativo', () => {
    expect(segmentiConsiglio('Oggi nāḍī alfa, poi Beta. Alfa breve la sera.', ['alfa', 'beta'], voci)).toEqual([
      { testo: 'Oggi ' },
      { testo: 'nāḍī alfa', praticaId: 'alfa' },
      { testo: ', poi ' },
      { testo: 'Beta', praticaId: 'beta' },
      { testo: '. ' },
      { testo: 'Alfa breve', praticaId: 'alfa' },
      { testo: ' la sera.' }
    ]);
  });

  it('riconosce i nomi anche con i diacritici scritti in forma scomposta', () => {
    const scomposto = 'Na\u0304d\u0323i\u0304 alfa';
    expect(segmentiConsiglio(scomposto, ['alfa'], voci)).toEqual([{ testo: 'Nāḍī alfa', praticaId: 'alfa' }]);
  });

  it('non rende link le pratiche non citate negli id', () => {
    expect(segmentiConsiglio('Gamma e Beta', ['beta'], voci)).toEqual([
      { testo: 'Gamma e ' },
      { testo: 'Beta', praticaId: 'beta' }
    ]);
  });

  it('un nome breve non diventa link dentro una parola più lunga', () => {
    const brevi = [voce({ id: 'om', nome: 'Om' }), voce({ id: 'beta', nome: 'Beta' })];
    expect(segmentiConsiglio('Ombra e alfabeta, poi Om.', ['om', 'beta'], brevi)).toEqual([
      { testo: 'Ombra e alfabeta, poi ' },
      { testo: 'Om', praticaId: 'om' },
      { testo: '.' }
    ]);
    expect(segmentiConsiglio('nāḍīOm', ['om'], brevi)).toEqual([{ testo: 'nāḍīOm' }]);
  });

  it('il ripiego diventa un elenco di link', () => {
    expect(segmentiConsiglio('Beta · Gamma', ['beta', 'gamma'], voci)).toEqual([
      { testo: 'Beta', praticaId: 'beta' },
      { testo: ' · ' },
      { testo: 'Gamma', praticaId: 'gamma' }
    ]);
  });
});
