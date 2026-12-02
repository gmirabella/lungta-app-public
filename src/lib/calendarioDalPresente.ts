import { dataNelFuso, EventoCalendario } from './calendarioUnificato';

// "Oggi" è il giorno civile nel fuso del luogo. Un evento con intervallo resta corrente
// finché non è finito il suo ultimo giorno; l'ordine ricevuto si conserva in entrambi gli elenchi.
export function dividiPerOggi(eventi: readonly EventoCalendario[], adesso: Date, fuso: string): { correnti: EventoCalendario[]; passati: EventoCalendario[] } {
  const oggi = dataNelFuso(adesso, fuso);
  const correnti: EventoCalendario[] = [], passati: EventoCalendario[] = [];
  for (const e of eventi) ((e.finoAl ?? e.data) >= oggi ? correnti : passati).push(e);
  return { correnti, passati };
}
