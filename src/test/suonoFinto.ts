import type { DipendenzeSuono, Lettore } from '../lib/suono';

export interface StatoFinto {
  didJustFinish?: boolean;
  playing?: boolean;
}

export interface LettoreFinto extends Lettore {
  sorgente: unknown;
  suonato: number;
  fermato: number;
  rimosso: boolean;
  schermoBloccato: { attivo: boolean; metadati?: Record<string, unknown> } | null;
  emetti(stato: StatoFinto): void;
}

export const CAMPANA = 101;
export const SILENZIO = 202;

// Lettori audio finti: registrano cosa l'app chiede e permettono di emettere gli eventi del lettore nativo.
export function suonoFinto(campana: number | null = CAMPANA) {
  const lettori: LettoreFinto[] = [];
  const modi: Record<string, unknown>[] = [];
  const dip: DipendenzeSuono = {
    campana,
    silenzio: SILENZIO,
    adesso: () => 0,
    impostaModo: async modo => {
      modi.push(modo);
    },
    creaLettore: sorgente => {
      const ascoltatori: ((s: StatoFinto) => void)[] = [];
      const l: LettoreFinto = {
        sorgente,
        suonato: 0,
        fermato: 0,
        rimosso: false,
        schermoBloccato: null,
        loop: false,
        play() {
          l.suonato += 1;
        },
        pause() {
          l.fermato += 1;
        },
        seekTo: async () => {},
        remove() {
          l.rimosso = true;
        },
        setActiveForLockScreen(attivo, metadati) {
          l.schermoBloccato = { attivo, metadati: metadati as Record<string, unknown> | undefined };
        },
        clearLockScreenControls() {
          l.schermoBloccato = null;
        },
        addListener(_evento, fn) {
          ascoltatori.push(fn);
          return { remove() {} };
        },
        emetti(stato) {
          ascoltatori.forEach(fn => fn(stato));
        }
      };
      lettori.push(l);
      return l;
    }
  };
  return {
    dip,
    lettori,
    modi,
    campane: () => lettori.filter(l => l.sorgente === CAMPANA),
    sottofondo: () => lettori.find(l => l.sorgente === SILENZIO)
  };
}
