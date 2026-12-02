import { posizioniPlanetarie } from '../lib/cieloPlanetario';

describe('posizioni planetarie geocentriche', () => {
  it('riproduce le longitudini tropicali apparenti NASA/JPL del 2 novembre 2026 a 0h UTC', () => {
    // NASA/JPL Horizons, OBSERVER, CENTER=500@399, QUANTITIES=31 (ObsEcLon), UTC.
    // https://ssd-api.jpl.nasa.gov/doc/horizons.html
    // Comandi corpi: 10, 301, 199, 299, 499, 599, 699. Effemeridi DE441 e satelliti JPL.
    // Coordinate apparenti nell'eclittica della data; tolleranza Astronomy Engine: 1 minuto d'arco.
    const riferimento = [
      ['sole', 'Sole', 219.5771788, 'Scorpione'],
      ['luna', 'Luna', 131.4705417, 'Leone'],
      ['mercurio', 'Mercurio', 225.5030745, 'Scorpione'],
      ['venere', 'Venere', 205.7655749, 'Bilancia'],
      ['marte', 'Marte', 139.1237153, 'Leone'],
      ['giove', 'Giove', 144.4435750, 'Leone'],
      ['saturno', 'Saturno', 9.2240259, 'Ariete']
    ] as const;
    const posizioni = posizioniPlanetarie(new Date('2026-11-02T00:00:00Z'));

    expect(posizioni).toHaveLength(riferimento.length);
    riferimento.forEach(([id, nome, longitudine, segno], indice) => {
      expect(posizioni[indice]).toMatchObject({ id, nome, segnoTropicale: segno });
      expect(Math.abs(posizioni[indice].longitudineTropicale - longitudine)).toBeLessThan(1 / 60);
    });
  });

  it('riproduce le coordinate siderali Lahiri a 0h UTC del 1 gennaio 2019', () => {
    // JPL ObsEcLon (stessi parametri del caso sopra) meno ayanāṃśa vero IAE 2019:
    // 24°07′05.99″, appendice E Swiss Ephemeris, tabella del 01.01.2019.
    // https://www.astro.com/swisseph/swisseph.htm (appendice E, tabella del 01.01.2019)
    // Attesi precalcolati da queste due fonti, senza richiamare il motore o ayanamsaLahiri nei test.
    const riferimento = [
      ['sole', 256.1382255, 'Dhanu'],
      ['luna', 198.2518773, 'Tulā'],
      ['mercurio', 239.7360500, 'Vṛścika'],
      ['venere', 209.3763198, 'Tulā'],
      ['marte', 335.8163849, 'Mīna'],
      ['giove', 227.6509753, 'Vṛścika'],
      ['saturno', 257.2584042, 'Dhanu']
    ] as const;
    const posizioni = posizioniPlanetarie(new Date('2019-01-01T00:00:00Z'));

    riferimento.forEach(([id, longitudine, segno], indice) => {
      expect(posizioni[indice]).toMatchObject({ id, segnoSiderale: segno });
      expect(Math.abs(posizioni[indice].longitudineSiderale - longitudine)).toBeLessThan(1 / 60);
    });
  });

  it('assegna Pesci e Ariete sui due lati di 360° nel transito di Marte pubblicato da JPL', () => {
    // JPL Horizons, stesse impostazioni: Marte 2019-Jan-01 00Z = 359.9347155°;
    // 2019-Jan-02 00Z = 0.6067799°. È un passaggio reale, non un angolo simulato.
    const prima = posizioniPlanetarie(new Date('2019-01-01T00:00:00Z')).find(p => p.id === 'marte')!;
    const dopo = posizioniPlanetarie(new Date('2019-01-02T00:00:00Z')).find(p => p.id === 'marte')!;

    expect(prima.segnoTropicale).toBe('Pesci');
    expect(dopo.segnoTropicale).toBe('Ariete');
    expect(Math.abs(prima.longitudineTropicale - 359.9347155)).toBeLessThan(1 / 60);
    expect(Math.abs(dopo.longitudineTropicale - 0.6067799)).toBeLessThan(1 / 60);
  });

  it('normalizza in Pesci siderali una longitudine tropicale inferiore all’ayanāṃśa', () => {
    const saturno = posizioniPlanetarie(new Date('2026-11-02T00:00:00Z')).find(p => p.id === 'saturno')!;

    expect(saturno.segnoTropicale).toBe('Ariete');
    expect(saturno.segnoSiderale).toBe('Mīna');
    expect(saturno.longitudineSiderale).toBeGreaterThanOrEqual(330);
    expect(saturno.longitudineSiderale).toBeLessThan(360);
  });

  it('rispetta il cambio di segno lunare Cancro–Leone verificato con JPL', () => {
    // JPL Horizons Moon 301, ObsEcLon: il 1 novembre 2026 l’ingresso a 120°
    // cade tra 04:18 UTC (119.9981491°) e 04:19 UTC (120.0079295°).
    // Margine di 3 minuti prima / dopo rispetto alla precisione di 1′ del motore.
    const prima = posizioniPlanetarie(new Date('2026-11-01T04:15:00Z')).find(p => p.id === 'luna')!;
    const dopo = posizioniPlanetarie(new Date('2026-11-01T04:22:00Z')).find(p => p.id === 'luna')!;

    expect(prima.segnoTropicale).toBe('Cancro');
    expect(dopo.segnoTropicale).toBe('Leone');
    expect(Math.abs(prima.longitudineTropicale - 119.9688072)).toBeLessThan(1 / 60);
    expect(Math.abs(dopo.longitudineTropicale - 120.0372698)).toBeLessThan(1 / 60);
  });
});
