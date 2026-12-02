import { apriSessioneSonora } from '../lib/suono';
import { CAMPANA, LettoreFinto, SILENZIO, suonoFinto } from '../test/suonoFinto';

let lettori: LettoreFinto[];
let modi: Record<string, unknown>[];
let corrente: ReturnType<typeof suonoFinto>;

function finte(campana: number | null = CAMPANA) {
  corrente = suonoFinto(campana);
  lettori = corrente.lettori;
  modi = corrente.modi;
  return corrente.dip;
}

const campane = () => lettori.filter(l => l.sorgente === CAMPANA);
const sottofondo = () => lettori.find(l => l.sorgente === SILENZIO);


describe('sessione sonora', () => {
  it('senza controlli nativi disponibili conserva campane e scadenza senza aprire il servizio di blocco schermo', () => {
    const dip = { ...finte(), controlliSistemaDisponibili: false };
    const alScadere = jest.fn();
    const sessione = apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: t => t >= 10, alScadere }, dip);
    expect(sottofondo()).toBeUndefined();
    expect(campane()[0].suonato).toBe(1);
    sessione.pausa();
    sessione.riprendi();
    sessione.battito(10);
    expect(alScadere).toHaveBeenCalledTimes(1);
    expect(campane()).toHaveLength(2);
    expect(lettori.every(l => l.schermoBloccato === null)).toBe(true);
    sessione.chiudi();
    campane()[1].emetti({ didJustFinish: true });
    expect(lettori.every(l => l.rimosso)).toBe(true);
  });

  it('all’avvio suona la campana e mostra nel controllo di sistema solo il nome del preset', () => {
    apriSessioneSonora({ titolo: '10 min · pioggia', campana: true, scaduto: () => false, alScadere: () => {} }, finte());

    expect(campane()).toHaveLength(1);
    expect(campane()[0].suonato).toBe(1);
    expect(sottofondo()?.loop).toBe(true);
    expect(sottofondo()?.schermoBloccato).toEqual({ attivo: true, metadati: { title: '10 min · pioggia' } });
  });

  it('a schermo bloccato la fine arriva dagli aggiornamenti del lettore nativo e suona una volta sola', () => {
    let adesso = 0;
    const alScadere = jest.fn();
    const dip = finte();
    dip.adesso = () => adesso;
    apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: t => t >= 180_000, alScadere }, dip);

    adesso = 179_000;
    sottofondo()!.emetti({ playing: true });
    expect(alScadere).not.toHaveBeenCalled();
    expect(campane()).toHaveLength(1);

    adesso = 180_500;
    sottofondo()!.emetti({ playing: true });
    sottofondo()!.emetti({ playing: true });
    expect(alScadere).toHaveBeenCalledTimes(1);
    expect(campane()).toHaveLength(2);
    expect(campane()[1].suonato).toBe(1);
  });

  it('dopo la campana di fine il controllo di sistema resta finché la campana non finisce, poi sparisce', () => {
    let adesso = 0;
    const dip = finte();
    dip.adesso = () => adesso;
    const sessione = apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: t => t >= 1000, alScadere: () => {} }, dip);
    adesso = 1000;
    sottofondo()!.emetti({});
    sessione.chiudi();

    expect(sottofondo()!.schermoBloccato?.attivo).toBe(true);
    campane()[1].emetti({ didJustFinish: true });
    expect(lettori.every(l => l.rimosso && l.schermoBloccato === null)).toBe(true);
  });

  it('chiusa prima dello scadere, nessun controllo di sistema resta acceso e nessuna campana di fine suona', () => {
    const sessione = apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: () => false, alScadere: () => {} }, finte());
    sessione.chiudi();
    sessione.chiudi();
    sessione.battito(Number.MAX_SAFE_INTEGER);

    expect(campane()).toHaveLength(1);
    expect(lettori.every(l => l.rimosso && l.schermoBloccato === null)).toBe(true);
  });

  it('finché il file della campana non è fornito, la sessione resta viva in silenzio senza campane', () => {
    apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: () => false, alScadere: () => {} }, finte(null));

    expect(lettori.map(l => l.sorgente)).toEqual([SILENZIO]);
    expect(sottofondo()!.schermoBloccato?.attivo).toBe(true);
  });

  it('un preset senza campana non suona né all’inizio né alla fine', () => {
    const sessione = apriSessioneSonora({ titolo: 'Timer', campana: false, scaduto: () => true, alScadere: () => {} }, finte());
    sessione.battito(1);

    expect(campane()).toHaveLength(0);
  });

  it('chiede di continuare in background e il fuoco audio esclusivo, necessario al controllo di sistema', () => {
    apriSessioneSonora({ titolo: 'Timer', campana: true, scaduto: () => false, alScadere: () => {} }, finte());

    expect(modi).toEqual([{ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }]);
  });

  it('in condivisione con un’altra app non prende il fuoco audio e non mostra controlli di sistema', () => {
    const alScadere = jest.fn();
    const sessione = apriSessioneSonora(
      { titolo: 'Autoguarigione', campana: true, condivisa: true, scaduto: t => t >= 10, alScadere },
      finte()
    );
    sessione.battito(10);

    expect(modi).toEqual([{ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'mixWithOthers' }]);
    expect(lettori.every(l => l.sorgente === CAMPANA && l.schermoBloccato === null)).toBe(true);
    expect(campane()).toHaveLength(2);
    expect(alScadere).toHaveBeenCalledTimes(1);
  });

  it('play e pausa dal controllo di sistema mettono in pausa e riprendono il timer', () => {
    const alPausaDiSistema = jest.fn();
    apriSessioneSonora(
      { titolo: 'Timer', campana: false, scaduto: () => false, alScadere: () => {}, alPausaDiSistema },
      finte()
    );
    // Durante il caricamento il lettore può dirsi fermo: non è una pausa chiesta dall'utente.
    sottofondo()!.emetti({ playing: false });
    expect(alPausaDiSistema).not.toHaveBeenCalled();

    sottofondo()!.emetti({ playing: true });
    sottofondo()!.emetti({ playing: false });
    sottofondo()!.emetti({ playing: false });
    expect(alPausaDiSistema.mock.calls).toEqual([[true]]);

    sottofondo()!.emetti({ playing: true });
    expect(alPausaDiSistema.mock.calls).toEqual([[true], [false]]);
  });

  it('la pausa chiesta dall’app ferma il sottofondo senza rimbalzare come pausa di sistema', () => {
    const alPausaDiSistema = jest.fn();
    const sessione = apriSessioneSonora(
      { titolo: 'Timer', campana: false, scaduto: () => false, alScadere: () => {}, alPausaDiSistema },
      finte()
    );
    sottofondo()!.emetti({ playing: true });
    sessione.pausa();
    sottofondo()!.emetti({ playing: false });
    sessione.riprendi();
    sottofondo()!.emetti({ playing: false });
    sottofondo()!.emetti({ playing: true });

    expect(sottofondo()!.suonato).toBe(2);
    expect(alPausaDiSistema).not.toHaveBeenCalled();
  });
});
