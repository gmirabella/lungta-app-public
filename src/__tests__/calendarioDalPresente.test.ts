import { EventoCalendario } from '../lib/calendarioUnificato';
import { dividiPerOggi } from '../lib/calendarioDalPresente';

const evento = (id: string, data: string, finoAl?: string): EventoCalendario => ({
  id, sistema: 'astronomia', nome: id, data, finoAl, convenzione: '', fonte: { testo: '' }, descrizione: '', stato: 'VERIFICATA'
});
const ids = (eventi: EventoCalendario[]) => eventi.map(e => e.id);

describe('dividiPerOggi', () => {
  const eventi = [
    evento('ieri', '2026-11-01'),
    evento('oggi', '2026-11-02'),
    evento('prossimo', '2026-11-04'),
    evento('tithi in corso', '2026-11-01', '2026-11-02'),
    evento('ṛtu in corso', '2026-10-22', '2026-12-21'),
    evento('tithi finito ieri', '2026-10-31', '2026-11-01')
  ];

  it('tiene fra i correnti gli eventi di oggi, quelli futuri e quelli ancora in corso, nell’ordine ricevuto', () => {
    const { correnti, passati } = dividiPerOggi(eventi, new Date('2026-11-02T10:00:00+01:00'), 'Europe/Rome');
    expect(ids(correnti)).toEqual(['oggi', 'prossimo', 'tithi in corso', 'ṛtu in corso']);
    expect(ids(passati)).toEqual(['ieri', 'tithi finito ieri']);
  });

  it('a mezzanotte e un minuto il giorno precedente è già passato', () => {
    const { passati } = dividiPerOggi(eventi, new Date('2026-11-02T00:01:00+01:00'), 'Europe/Rome');
    expect(ids(passati)).toEqual(['ieri', 'tithi finito ieri']);
  });

  it('un minuto prima di mezzanotte il giorno è ancora quello di ieri', () => {
    const { passati } = dividiPerOggi(eventi, new Date('2026-11-01T23:59:00+01:00'), 'Europe/Rome');
    expect(passati).toEqual([]);
  });

  it('nel giorno del cambio d’ora il riferimento resta il giorno civile del fuso', () => {
    // 25 ottobre 2026: a Roma le 3:00 legali tornano alle 2:00 solari.
    const cambio = [evento('24', '2026-10-24'), evento('25', '2026-10-25')];
    expect(ids(dividiPerOggi(cambio, new Date('2026-10-25T00:30:00+02:00'), 'Europe/Rome').passati)).toEqual(['24']);
    expect(ids(dividiPerOggi(cambio, new Date('2026-10-25T23:30:00+01:00'), 'Europe/Rome').passati)).toEqual(['24']);
  });

  it('lo stesso istante divide in modo diverso secondo il fuso del luogo', () => {
    const istante = new Date('2026-11-01T20:00:00Z');
    expect(ids(dividiPerOggi(eventi, istante, 'Europe/Rome').passati)).toEqual([]);
    expect(ids(dividiPerOggi(eventi, istante, 'Asia/Tokyo').passati)).toEqual(['ieri', 'tithi finito ieri']);
  });
});
