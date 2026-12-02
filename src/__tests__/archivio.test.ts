import { presetDaScheda, Scheda, schedaPerId, schedeDellaFamiglia } from '../lib/archivio';

const voce = (id: string, campi: Partial<Scheda> = {}): Scheda => ({
  id, nome: id, tipo_voce: 'pratica', tipo: 'pranayama', tradizione: 'yoga', stato: 'verificato',
  richiedeIniziazione: false, irata: false, ...campi
});

describe('schede dell\'Archivio', () => {
  it('mostra solo le voci verificate, senza iniziazione e non irate', () => {
    const voci = [
      voce('libera'),
      voce('da-verificare', { stato: 'DA_VERIFICARE' }),
      voce('con-iniziazione', { richiedeIniziazione: true }),
      voce('irata', { irata: true }),
      voce('iniziazione-ignota', { richiedeIniziazione: 'CONTENUTO_DA_FORNIRE' }),
      voce('irata-ignota', { irata: 'CONTENUTO_DA_FORNIRE' }),
      voce('divinita-irata', { tipo_voce: 'divinita', irata: true }),
      voce('rimedio', { tipo_voce: 'rimedio', tipo: 'tisana', tradizione: 'ayurveda', richiedeIniziazione: undefined, irata: undefined, famiglia: 'respiro' })
    ];
    expect(schedeDellaFamiglia('respiro', voci).map(v => v.id)).toEqual(['libera', 'rimedio']);
  });

  it('da una scheda nasce un preset con nome, famiglia, pratica, durata minima e link', () => {
    expect(presetDaScheda(voce('respiro-lento', { nome: 'Respiro lento', famiglia: 'respiro', durataMin: 12, link: 'https://example.org/r' })))
      .toEqual({ nome: 'Respiro lento', famiglia: 'respiro', praticaId: 'respiro-lento', durataSec: 720, link: 'https://example.org/r', campana: true });
  });

  it('il preset tralascia durata ignota, link non web e famiglia sconosciuta', () => {
    expect(presetDaScheda(voce('x', { nome: 'X', famiglia: 'inventata', durataMin: 'CONTENUTO_DA_FORNIRE', link: 'file:///audio.mp3' })))
      .toEqual({ nome: 'X', praticaId: 'x', campana: true });
  });

  it('nella knowledge base attuale Śītalī, ancora da verificare, non compare', () => {
    expect(schedeDellaFamiglia('respiro').map(v => v.nome)).not.toContain('Śītalī');
  });
});

describe('scheda da un link', () => {
  const voci = [
    voce('aperta', { famiglia: 'respiro' }),
    voce('nascosta', { stato: 'DA_VERIFICARE' }),
    voce('con-iniziazione', { richiedeIniziazione: true }),
    voce('irata', { irata: true }),
    voce('etichetta', { tipo_voce: 'etichetta_stato' })
  ];

  it('apre una voce visibile con la sua famiglia', () => {
    expect(schedaPerId('aperta', voci)).toEqual({ scheda: voci[0], famiglia: 'respiro' });
  });

  it('non apre voci nascoste, che non sono schede o che non esistono', () => {
    expect(['nascosta', 'con-iniziazione', 'irata', 'etichetta', 'mancante'].map(id => schedaPerId(id, voci))).toEqual([null, null, null, null, null]);
  });

  it('nella knowledge base attuale una voce ancora da verificare non si apre', () => {
    expect(schedaPerId('baduanjin')).toBeNull();
  });
});
