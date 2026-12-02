import { candidate, Contesto, filtra, punteggio, PESI, Voce } from '../lib/candidate';

function voce(over: Partial<Voce> = {}): Voce {
  return {
    tipo_voce: 'pratica',
    id: 'p',
    nome: 'Pratica di prova',
    tradizione: 'yoga',
    tipo: 'pranayama',
    stato: 'verificato',
    focus: ['mente'],
    daEvitareIn: [],
    richiedeTrasmissione: false,
    richiedeIniziazione: false,
    irata: false,
    ...over
  };
}

function contesto(over: Partial<Contesto> = {}): Contesto {
  return {
    giornoLunare: 5,
    faseLunare: 'crescente',
    faseCiclo: 'follicolare',
    ora: 'mattina',
    cercandoAttivamente: false,
    allattamento: false,
    postparto: false,
    stomacoPieno: false,
    navaratri: false,
    puntoSolare: null,
    tradizioniAttive: ['yoga', 'ayurveda', 'gelug_ngalso', 'medicina_cinese'],
    trasmissioni: [],
    iniziazioni: [],
    stato: null,
    zona: null,
    tema: null,
    squilibri: [],
    minutiPerFocus: { corpo: 0, mente: 0 },
    minutiPerTradizione: {},
    allenamentiRecenti: 0,
    ...over
  };
}

const ids = (voci: Voce[]) => voci.map(v => v.id);

describe('filtra', () => {
  it('tiene una pratica verificata senza controindicazioni', () => {
    expect(ids(filtra([voce()], contesto()))).toEqual(['p']);
  });

  it('considera solo pratiche e rimedi', () => {
    const voci = [voce({ id: 'a' }), voce({ id: 'r', tipo_voce: 'rimedio' }), voce({ id: 'd', tipo_voce: 'divinita' })];
    expect(ids(filtra(voci, contesto()))).toEqual(['a', 'r']);
  });

  it('esclude le voci DA_VERIFICARE', () => {
    expect(filtra([voce({ stato: 'DA_VERIFICARE' })], contesto())).toEqual([]);
  });

  it('esclude le voci irate, anche quando il dato manca', () => {
    expect(filtra([voce({ irata: true })], contesto())).toEqual([]);
    expect(filtra([voce({ irata: 'CONTENUTO_DA_FORNIRE' })], contesto())).toEqual([]);
  });

  it('esclude le tradizioni disattivate', () => {
    expect(filtra([voce({ tradizione: 'shivaismo' })], contesto())).toEqual([]);
  });

  describe('iniziazione e trasmissione', () => {
    it('esclude chi richiede un\'iniziazione non ricevuta', () => {
      expect(filtra([voce({ richiedeIniziazione: true, divinitaId: 'd1' })], contesto())).toEqual([]);
    });

    it('tiene chi richiede un\'iniziazione ricevuta (per divinità o per id)', () => {
      const v = voce({ richiedeIniziazione: true, divinitaId: 'd1' });
      expect(filtra([v], contesto({ iniziazioni: ['d1'] }))).toHaveLength(1);
      expect(filtra([voce({ richiedeIniziazione: true })], contesto({ iniziazioni: ['p'] }))).toHaveLength(1);
    });

    it('esclude chi richiede una trasmissione non ricevuta', () => {
      expect(filtra([voce({ richiedeTrasmissione: true, divinitaId: 'd1' })], contesto())).toEqual([]);
    });

    it('tiene chi richiede una trasmissione ricevuta', () => {
      const v = voce({ richiedeTrasmissione: true, divinitaId: 'd1' });
      expect(filtra([v], contesto({ trasmissioni: ['d1'] }))).toHaveLength(1);
    });

    it('esclude per prudenza quando trasmissione o iniziazione non sono note', () => {
      expect(filtra([voce({ richiedeTrasmissione: 'CONTENUTO_DA_FORNIRE' })], contesto())).toEqual([]);
      expect(filtra([voce({ richiedeIniziazione: 'CONTENUTO_DA_FORNIRE' })], contesto())).toEqual([]);
    });
  });

  describe('controindicazioni', () => {
    it('mestruazione esclude solo nella fase mestruale', () => {
      const v = voce({ daEvitareIn: ['mestruazione'] });
      expect(filtra([v], contesto({ faseCiclo: 'mestruale' }))).toEqual([]);
      expect(filtra([v], contesto({ faseCiclo: 'luteale' }))).toHaveLength(1);
    });

    it('gravidanza esclude solo con l\'interruttore attivo', () => {
      const v = voce({ daEvitareIn: ['gravidanza'] });
      expect(filtra([v], contesto({ cercandoAttivamente: true }))).toEqual([]);
      expect(filtra([v], contesto({ cercandoAttivamente: false }))).toHaveLength(1);
    });

    it('allattamento e postparto escludono solo quando segnalati', () => {
      expect(filtra([voce({ daEvitareIn: ['allattamento'] })], contesto({ allattamento: true }))).toEqual([]);
      expect(filtra([voce({ daEvitareIn: ['allattamento'] })], contesto())).toHaveLength(1);
      expect(filtra([voce({ daEvitareIn: ['postparto'] })], contesto({ postparto: true }))).toEqual([]);
    });

    it('stomaco pieno esclude solo quando segnalato', () => {
      expect(filtra([voce({ daEvitareIn: ['stomaco_pieno'] })], contesto({ stomacoPieno: true }))).toEqual([]);
      expect(filtra([voce({ daEvitareIn: ['stomaco_pieno'] })], contesto())).toHaveLength(1);
    });

    it('sera esclude la sera e la notte', () => {
      const v = voce({ daEvitareIn: ['sera'] });
      expect(filtra([v], contesto({ ora: 'sera' }))).toEqual([]);
      expect(filtra([v], contesto({ ora: 'notte' }))).toEqual([]);
      expect(filtra([v], contesto({ ora: 'mattina' }))).toHaveLength(1);
    });

    it('controindicazioni non note escludono quando una qualunque controindicazione è attiva', () => {
      const v = voce({ daEvitareIn: 'CONTENUTO_DA_FORNIRE' });
      expect(filtra([v], contesto({ cercandoAttivamente: true }))).toEqual([]);
      expect(filtra([v], contesto({ allattamento: true }))).toEqual([]);
      expect(filtra([v], contesto({ faseCiclo: 'mestruale' }))).toEqual([]);
      expect(filtra([v], contesto())).toHaveLength(1);
    });
  });
});

describe('punteggio', () => {
  it('vale zero senza segnali', () => {
    expect(punteggio(voce(), contesto())).toBe(0);
  });

  it('premia il tema della semina solo tramite i temi della voce', () => {
    const v = voce({ temi: ['tema-a'] });
    expect(punteggio(v, contesto({ tema: 'tema-a' }))).toBe(PESI.tema);
    expect(punteggio(v, contesto({ tema: 'tema-b' }))).toBe(0);
    expect(punteggio(voce(), contesto({ tema: 'tema-a' }))).toBe(0);
  });

  it('premia lo stato e la zona scelti solo tramite i collegamenti della voce', () => {
    const v = voce({ stati: ['rabbia'], zone: ['anche'] });
    expect(punteggio(v, contesto({ stato: 'rabbia' }))).toBe(PESI.stato);
    expect(punteggio(v, contesto({ zona: 'anche' }))).toBe(PESI.zona);
    expect(punteggio(v, contesto({ stato: 'paura', zona: 'gola' }))).toBe(0);
    expect(punteggio(voce(), contesto({ stato: 'rabbia' }))).toBe(0);
  });

  it('premia ogni squilibrio del giorno 8 che la voce riequilibra', () => {
    const v = voce({ tipo_voce: 'rimedio', squilibri: ['vata', 'pitta'] });
    expect(punteggio(v, contesto({ squilibri: ['vata'] }))).toBe(PESI.squilibrio);
    expect(punteggio(v, contesto({ squilibri: ['vata', 'pitta'] }))).toBe(2 * PESI.squilibrio);
  });

  it('premia ogni momento propizio in corso', () => {
    const v = voce({
      momentiPropizi: [
        { tipo: 'giorno_lunare', valori: [8, 15] },
        { tipo: 'fase_lunare', valore: 'piena' },
        { tipo: 'fase_ciclo', valore: 'luteale' },
        { tipo: 'punto_solare', valore: 'solstizio_inverno' },
        { tipo: 'navaratri' },
        { tipo: 'ora', valore: 'sera' }
      ]
    });
    expect(punteggio(v, contesto())).toBe(0);
    expect(punteggio(v, contesto({ giornoLunare: 15, faseLunare: 'piena' }))).toBe(2 * PESI.momentoPropizio);
    expect(
      punteggio(v, contesto({ faseCiclo: 'luteale', puntoSolare: 'solstizio_inverno', navaratri: true, ora: 'sera' }))
    ).toBe(4 * PESI.momentoPropizio);
  });

  it('riequilibra corpo e mente sugli ultimi 7 giorni', () => {
    const corpo = voce({ focus: ['corpo'] });
    const mente = voce({ focus: ['mente'] });
    const piuMente = contesto({ minutiPerFocus: { corpo: 10, mente: 90 } });
    expect(punteggio(corpo, piuMente)).toBe(PESI.equilibrioFocus);
    expect(punteggio(mente, piuMente)).toBe(0);
    expect(punteggio(mente, contesto({ minutiPerFocus: { corpo: 90, mente: 10 } }))).toBe(PESI.equilibrioFocus);
    expect(punteggio(corpo, contesto({ minutiPerFocus: { corpo: 30, mente: 30 } }))).toBe(0);
  });

  it('favorisce le tradizioni praticate meno negli ultimi 7 giorni', () => {
    const c = contesto({ minutiPerTradizione: { yoga: 75, ayurveda: 25 } });
    expect(punteggio(voce({ tradizione: 'yoga' }), c)).toBeCloseTo(0.25 * PESI.equilibrioTradizione);
    expect(punteggio(voce({ tradizione: 'gelug_ngalso' }), c)).toBeCloseTo(PESI.equilibrioTradizione);
    expect(punteggio(voce({ tradizione: 'yoga' }), contesto())).toBe(0);
  });

  it('dopo Muay Thai o Sparring recenti favorisce le pratiche di recupero', () => {
    const c = contesto({ allenamentiRecenti: 2 });
    expect(punteggio(voce({ tipo: 'yoga_nidra' }), c)).toBe(PESI.recuperoDopoAllenamento);
    expect(punteggio(voce({ tipo_voce: 'rimedio', tipo: 'massaggio' }), c)).toBe(PESI.recuperoDopoAllenamento);
    expect(punteggio(voce({ tipo: 'esercizio_corpo' }), c)).toBe(0);
    expect(punteggio(voce({ tipo: 'yoga_nidra' }), contesto())).toBe(0);
  });

  it('ignora i collegamenti non ancora forniti', () => {
    const v = voce({ stati: 'CONTENUTO_DA_FORNIRE', focus: 'CONTENUTO_DA_FORNIRE', momentiPropizi: 'CONTENUTO_DA_FORNIRE' });
    expect(punteggio(v, contesto({ stato: 'rabbia', minutiPerFocus: { corpo: 0, mente: 60 } }))).toBe(0);
  });
});

describe('candidate', () => {
  it('ordina per punteggio decrescente e a parità per id, dopo il filtro', () => {
    const voci = [
      voce({ id: 'c' }),
      voce({ id: 'b', stati: ['rabbia'] }),
      voce({ id: 'a' }),
      voce({ id: 'z', stato: 'DA_VERIFICARE', stati: ['rabbia'] })
    ];
    expect(ids(candidate(voci, contesto({ stato: 'rabbia' })))).toEqual(['b', 'a', 'c']);
  });

  it('restituisce al massimo n candidate', () => {
    const voci = Array.from({ length: 15 }, (_, i) => voce({ id: `v${String(i).padStart(2, '0')}` }));
    expect(candidate(voci, contesto())).toHaveLength(10);
    expect(candidate(voci, contesto(), 8)).toHaveLength(8);
  });

  it('è deterministica e non dipende dall\'ordine di ingresso', () => {
    const voci = [voce({ id: 'm', focus: ['corpo'] }), voce({ id: 'k' }), voce({ id: 'x', zone: ['gola'] })];
    const c = contesto({ zona: 'gola', minutiPerFocus: { corpo: 0, mente: 40 } });
    const prima = ids(candidate(voci, c));
    expect(ids(candidate([...voci].reverse(), c))).toEqual(prima);
    expect(prima).toEqual(['x', 'm', 'k']);
  });

  it('non modifica le voci ricevute', () => {
    const voci = [voce({ id: 'b' }), voce({ id: 'a' })];
    const copia = JSON.parse(JSON.stringify(voci));
    candidate(voci, contesto());
    expect(voci).toEqual(copia);
  });
});
