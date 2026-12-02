import { avvia, daSalvare, effettivoSec, ferma, pausa, riprendi, scaduto } from '../lib/timer';

const T0 = Date.UTC(2026, 9, 29, 7, 0, 0);
const s = (sec: number) => T0 + sec * 1000;

describe('timer', () => {
  it('esclude le pause dal tempo effettivo', () => {
    let t = avvia(600, s(0));
    t = pausa(t, s(100));
    t = riprendi(t, s(160));
    expect(effettivoSec(t, s(200))).toBe(140);
  });

  it('al ritorno dal background il tempo si ricalcola dai timestamp', () => {
    const t = avvia(1800, s(0));
    expect(effettivoSec(t, s(900))).toBe(900);
  });

  it('una pausa lasciata aperta in background non conta', () => {
    const t = pausa(avvia(1800, s(0)), s(100));
    expect(effettivoSec(t, s(1000))).toBe(100);
  });

  it('allo scadere della durata la sessione è finita e non supera la durata', () => {
    const t = avvia(600, s(0));
    expect(scaduto(t, s(599))).toBe(false);
    expect(scaduto(t, s(600))).toBe(true);
    expect(effettivoSec(ferma(t, s(700)), s(800))).toBe(600);
  });

  it('una sessione di 119 secondi effettivi non si salva', () => {
    expect(daSalvare(ferma(avvia(600, s(0)), s(119)))).toBe(false);
  });

  it('una sessione di 120 secondi effettivi si salva', () => {
    expect(daSalvare(ferma(avvia(600, s(0)), s(120)))).toBe(true);
  });

  it('la soglia conta il tempo effettivo, pause escluse', () => {
    let t = avvia(600, s(0));
    t = pausa(t, s(60));
    t = riprendi(t, s(100));
    expect(daSalvare(ferma(t, s(150)))).toBe(false);
  });
});
