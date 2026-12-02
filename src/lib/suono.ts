import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { isRunningInExpoGo } from 'expo';
import type { AudioMetadata, AudioMode, AudioSource, AudioStatus } from 'expo-audio';

export interface Lettore {
  loop: boolean;
  play(): void;
  pause(): void;
  seekTo(secondi: number): Promise<void>;
  remove(): void;
  setActiveForLockScreen(attivo: boolean, metadati?: AudioMetadata, opzioni?: object): void;
  clearLockScreenControls(): void;
  addListener(evento: 'playbackStatusUpdate', fn: (stato: Partial<AudioStatus>) => void): { remove(): void };
}

export interface DipendenzeSuono {
  controlliSistemaDisponibili?: boolean;
  campana: AudioSource | null;
  silenzio: AudioSource;
  impostaModo(modo: Partial<AudioMode>): Promise<void>;
  creaLettore(sorgente: AudioSource): Lettore;
  adesso(): number;
}

export interface OpzioniSessione {
  titolo: string;
  campana: boolean;
  // Accanto a un'altra app che suona (la diretta su YouTube): niente fuoco audio esclusivo, niente controllo di sistema.
  condivisa?: boolean;
  scaduto(adesso: number): boolean;
  alScadere(): void;
  alPausaDiSistema?(inPausa: boolean): void;
}

export interface SessioneSonora {
  battito(adesso: number): void;
  chiudi(): void;
  pausa(): void;
  riprendi(): void;
}

// Oltre questo margine la campana di fine si considera finita anche senza l'evento del lettore.
const CODA_CAMPANA_MS = 90_000;

export function apriSessioneSonora(opzioni: OpzioniSessione, dip: DipendenzeSuono): SessioneSonora {
  const lettori: Lettore[] = [];
  const crea = (sorgente: AudioSource) => {
    const l = dip.creaLettore(sorgente);
    lettori.push(l);
    return l;
  };

  const condivisa = opzioni.condivisa ?? false;
  const controlliDisponibili = dip.controlliSistemaDisponibili ?? true;
  const usaControlliSistema = !condivisa && controlliDisponibili;
  dip.impostaModo({
    playsInSilentMode: true,
    shouldPlayInBackground: controlliDisponibili,
    interruptionMode: usaControlliSistema ? 'doNotMix' : 'mixWithOthers'
  });

  let campanaFine: Lettore | null = null;
  const suona = () => {
    if (!opzioni.campana || dip.campana === null) return null;
    const l = crea(dip.campana);
    l.play();
    return l;
  };
  suona();

  let finita = false;
  let chiusa = false;
  function battito(adesso: number) {
    if (finita || chiusa || !opzioni.scaduto(adesso)) return;
    finita = true;
    campanaFine = suona();
    opzioni.alScadere();
  }

  let sottofondo: Lettore | null = null;
  // Stato voluto dall'app; "confermato" evita di leggere come pausa il lettore ancora in caricamento.
  let suonaVoluto = true;
  let confermato = false;
  function aggiornato(stato: Partial<AudioStatus>) {
    battito(dip.adesso());
    if (finita || chiusa || stato.playing === undefined) return;
    if (stato.playing === suonaVoluto) {
      confermato = true;
      return;
    }
    if (!confermato) return;
    // Il cambio non viene dall'app: è il play o la pausa del controllo di sistema.
    suonaVoluto = stato.playing;
    opzioni.alPausaDiSistema?.(!stato.playing);
  }

  if (usaControlliSistema) {
    // Il sottofondo in loop tiene acceso il servizio in primo piano di Android, che mostra il controllo di sistema.
    sottofondo = crea(dip.silenzio);
    sottofondo.loop = true;
    sottofondo.setActiveForLockScreen(true, { title: opzioni.titolo });
    sottofondo.play();
    // A schermo bloccato i timer JS di Android si fermano: il battito arriva dagli aggiornamenti del lettore nativo.
    sottofondo.addListener('playbackStatusUpdate', aggiornato);
  }

  function voluto(suona: boolean) {
    if (chiusa || suonaVoluto === suona) return;
    suonaVoluto = suona;
    confermato = false;
    if (suona) sottofondo?.play();
    else sottofondo?.pause();
  }

  let rilasciata = false;
  let riserva: ReturnType<typeof setTimeout> | undefined;
  function rilascia() {
    if (rilasciata) return;
    rilasciata = true;
    clearTimeout(riserva);
    for (const l of lettori) {
      l.clearLockScreenControls();
      l.remove();
    }
  }

  function chiudi() {
    if (chiusa) return;
    chiusa = true;
    if (!campanaFine) return rilascia();
    // Il controllo di sistema tiene vivo il processo finché la campana di fine non ha finito di suonare.
    campanaFine.addListener('playbackStatusUpdate', stato => {
      if (stato.didJustFinish) rilascia();
    });
    riserva = setTimeout(rilascia, CODA_CAMPANA_MS);
  }

  return { battito, chiudi, pausa: () => voluto(false), riprendi: () => voluto(true) };
}

// Campana e silenzio stanno nel bundle (src/audio, fonti in LICENZA.md): funzionano offline dal primo avvio.
export const dipendenzeExpo: DipendenzeSuono = {
  // Il plugin configura il servizio nell'app compilata, non nel client Expo Go.
  controlliSistemaDisponibili: !isRunningInExpoGo(),
  campana: require('../audio/campana.mp3'),
  silenzio: require('../audio/silenzio.mp3'),
  impostaModo: setAudioModeAsync,
  creaLettore: sorgente => createAudioPlayer(sorgente, { updateInterval: 1000 }),
  adesso: Date.now
};
