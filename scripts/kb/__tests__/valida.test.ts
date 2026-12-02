import fs from 'fs';
import os from 'os';
import path from 'path';
import { compila, validaCartella } from '../valida';

function cartellaCon(file: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kb-'));
  for (const [nome, testo] of Object.entries(file)) {
    fs.mkdirSync(path.dirname(path.join(dir, nome)), { recursive: true });
    fs.writeFileSync(path.join(dir, nome), testo);
  }
  return dir;
}

const statoRabbia = (extra = '') => `---
tipo_voce: etichetta_stato
id: rabbia
nome: "Rabbia"
chakra: [chakra-cuore]
${extra}stato: DA_VERIFICARE
---

Note.
`;

const fonte = 'fonte:\n  testo: "Lama Gangchen, Autoguarigione"\n';

describe('validaCartella', () => {
  it('una voce senza fonte fa fallire la validazione', () => {
    const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': statoRabbia() }));
    expect(voci).toEqual([]);
    expect(errori).toEqual([expect.objectContaining({ file: 'stati/rabbia.md', messaggio: expect.stringContaining('fonte') })]);
  });

  it('una voce valida compare nell\'output', () => {
    const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': statoRabbia(fonte) }));
    expect(errori).toEqual([]);
    expect(voci).toEqual([
      expect.objectContaining({ tipo_voce: 'etichetta_stato', id: 'rabbia', nome: 'Rabbia', chakra: ['chakra-cuore'] })
    ]);
  });

  it('un riferimento conserva le letture selezionabili senza richiederle alle voci precedenti', () => {
    const riferimento = `---
tipo_voce: riferimento
id: lettura-prova
nome: Lettura di prova
tradizione: personale
famiglia: altro
testo: Cornice della lettura.
letture:
  "0": Domenica, giorno del Sole.
  Toro: Semplicità e concretezza.
${fonte}stato: verificato
---
`;
    const precedente = riferimento.replace('id: lettura-prova', 'id: riferimento-precedente')
      .replace('letture:\n  "0": Domenica, giorno del Sole.\n  Toro: Semplicità e concretezza.\n', '');
    const { voci, errori } = validaCartella(cartellaCon({
      'letture/prova.md': riferimento,
      'letture/precedente.md': precedente
    }));
    expect(errori).toEqual([]);
    expect(voci).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'lettura-prova', letture: { '0': 'Domenica, giorno del Sole.', Toro: 'Semplicità e concretezza.' } }),
      expect.objectContaining({ id: 'riferimento-precedente', testo: 'Cornice della lettura.' })
    ]));
    expect(voci.find(v => v.id === 'riferimento-precedente')).not.toHaveProperty('letture');
  });

  it('una pratica può indicare i temi della semina a cui è collegata', () => {
    const pratica = `---
tipo_voce: pratica
id: pratica-prova
nome: "Pratica di prova"
tradizione: yoga
tipo: pranayama
focus: [mente]
durataMin: 5
durataMax: 10
temi: [radicamento]
daEvitareIn: []
richiedeTrasmissione: false
richiedeIniziazione: false
irata: false
${fonte}stato: DA_VERIFICARE
---
`;
    const { voci, errori } = validaCartella(cartellaCon({ 'corpo/prova.md': pratica }));
    expect(errori).toEqual([]);
    expect(voci[0]).toMatchObject({ id: 'pratica-prova', temi: ['radicamento'] });
  });

  it('un campo fuori schema fa fallire la validazione', () => {
    const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': statoRabbia(fonte + 'colore_preferito: rosso\n') }));
    expect(voci).toEqual([]);
    expect(errori).toEqual([expect.objectContaining({ messaggio: expect.stringContaining('colore_preferito') })]);
  });

  it.each([
    ['stato', statoRabbia(fonte).replace('stato: DA_VERIFICARE', 'stato: approvato')],
    ['chakra', statoRabbia(fonte).replace('chakra-cuore', 'chakra-terzo-occhio')]
  ])('un valore non ammesso in %s fa fallire la validazione', (campo, testo) => {
    const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': testo }));
    expect(voci).toEqual([]);
    expect(errori).toEqual([expect.objectContaining({ messaggio: expect.stringContaining(campo) })]);
  });

  it.each([
    ['senza frontmatter', '# Solo testo\n', 'frontmatter'],
    ['con YAML non valido', '---\nid: [aperta\n---\n', 'YAML']
  ])('un file %s dà un errore invece di interrompere la validazione', (_, testo, parola) => {
    const { voci, errori } = validaCartella(cartellaCon({ 'rotto.md': testo, 'stati/rabbia.md': statoRabbia(fonte) }));
    expect(voci).toHaveLength(1);
    expect(errori).toEqual([expect.objectContaining({ file: 'rotto.md', messaggio: expect.stringContaining(parola) })]);
  });

  it('due voci con lo stesso id fanno fallire la seconda', () => {
    const { voci, errori } = validaCartella(cartellaCon({ 'stati/a.md': statoRabbia(fonte), 'stati/b.md': statoRabbia(fonte) }));
    expect(voci).toHaveLength(1);
    expect(errori).toEqual([expect.objectContaining({ file: 'stati/b.md', messaggio: expect.stringContaining('rabbia') })]);
  });

  it('la knowledge base del repository è valida', () => {
    const { voci, errori } = validaCartella(path.join(__dirname, '../../../knowledge'));
    expect(errori).toEqual([]);
    expect(voci.length).toBeGreaterThan(90);
  });

  describe('compila', () => {
    const voci = () => validaCartella(cartellaCon({ 'stati/rabbia.md': statoRabbia(fonte) })).voci;

    it('la versione è stabile se le voci non cambiano', () => {
      expect(compila(voci()).versione).toBe(compila(voci()).versione);
    });

    it('la versione cambia se cambia una voce', () => {
      const cambiate = validaCartella(cartellaCon({ 'stati/rabbia.md': statoRabbia(fonte).replace('"Rabbia"', '"Collera"') })).voci;
      expect(compila(cambiate).versione).not.toBe(compila(voci()).versione);
    });
  });

  describe('CONTENUTO_DA_FORNIRE', () => {
    const conSegnaposto = statoRabbia(fonte).replace('chakra: [chakra-cuore]', 'chakra: CONTENUTO_DA_FORNIRE');

    it('è ammesso in qualunque campo se la voce è DA_VERIFICARE', () => {
      const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': conSegnaposto }));
      expect(errori).toEqual([]);
      expect(voci).toEqual([expect.objectContaining({ chakra: 'CONTENUTO_DA_FORNIRE' })]);
    });

    it('fa fallire una voce verificata', () => {
      const verificata = conSegnaposto.replace('stato: DA_VERIFICARE', 'stato: verificato');
      const { voci, errori } = validaCartella(cartellaCon({ 'stati/rabbia.md': verificata }));
      expect(voci).toEqual([]);
      expect(errori).toEqual([expect.objectContaining({ messaggio: expect.stringContaining('CONTENUTO_DA_FORNIRE') })]);
    });
  });
});
