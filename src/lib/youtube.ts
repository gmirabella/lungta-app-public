import type { Preset } from './preset';

const HOST_YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];
// Gli id dei video YouTube sono 11 caratteri tra lettere, cifre, "-" e "_".
const ID = /^[A-Za-z0-9_-]{11}$/;

// Dal link salvato nel preset, l'id del video per il player incorporato. Si ignorano t=, list=, start_radio e simili.
export function idYoutube(link: string): string | null {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (!HOST_YOUTUBE.includes(url.hostname)) return null;
  const parti = url.pathname.split('/').filter(Boolean);
  let id: string | null | undefined;
  if (url.hostname === 'youtu.be') id = parti[0];
  else if (parti[0] === 'watch') id = url.searchParams.get('v');
  else if (['embed', 'shorts', 'live', 'v'].includes(parti[0])) id = parti[1];
  return id && ID.test(id) ? id : null;
}

// La pausa o il play toccati sul player di YouTube si riflettono sul timer; gli altri stati non contano.
export function cambioDaYoutube(stato: string, inPausa: boolean): 'pausa' | 'ripresa' | null {
  if (stato === 'paused' && !inPausa) return 'pausa';
  if (stato === 'playing' && inPausa) return 'ripresa';
  return null;
}

const PRATICA_SEME = 'autoguarigione-ngalso-ii';
const NOMI_SEME = ['Autoguarigione II · corto', 'Autoguarigione II · lungo'];

// Le due Autoguarigioni del seme con un video (riconosciute per pratica o nome, non quelle dell'utente):
// la più breve è la corta, la più lunga è la lunga.
export function sceltaAutoguarigione(preset: Preset[]): { corta?: Preset; lunga?: Preset } {
  const conVideo = preset
    .filter(p => p.famiglia === 'autoguarigione' && (p.praticaId === PRATICA_SEME || NOMI_SEME.includes(p.nome)))
    .filter(p => p.link && idYoutube(p.link))
    .sort((a, b) => (a.durataSec ?? 0) - (b.durataSec ?? 0));
  if (conVideo.length < 2) return {};
  return { corta: conVideo[0], lunga: conVideo[conVideo.length - 1] };
}

// Origine della pagina del player: l'identità dell'app, come chiede YouTube (Referer), non youtube.com
// (che dà l'errore 152) né un host di terzi. Non viene mai contattata: serve solo come origine e Referer.
export const ORIGINE_EMBED = 'https://com.example.lungta';

// Pagina locale con l'IFrame API: origin e widget_referrer coincidono con l'origine della pagina,
// così il player riceve un Referer valido e non rifiuta l'embed (errore 153).
export function htmlPlayer(id: string): string {
  if (!ID.test(id)) throw new Error('id YouTube non valido');
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;height:100%;background:#000}#player{width:100%;height:100%}</style>
</head>
<body>
<div id="player"></div>
<script>
var invia = function (m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
var tag = document.createElement('script');
tag.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(tag);
var player;
function onYouTubeIframeAPIReady() {
  player = new YT.Player('player', {
    width: '100%', height: '100%',
    videoId: '${id}',
    playerVars: {
      playsinline: 1, enablejsapi: 1, rel: 0,
      origin: '${ORIGINE_EMBED}',
      widget_referrer: '${ORIGINE_EMBED}'
    },
    events: {
      onReady: function () { invia({ tipo: 'pronto' }); },
      onStateChange: function (e) { invia({ tipo: 'stato', valore: e.data }); },
      onError: function (e) { invia({ tipo: 'errore', codice: e.data }); }
    }
  });
}
</script>
</body>
</html>`;
}

const STATI_PLAYER: Record<number, string> = { [-1]: 'unstarted', 0: 'ended', 1: 'playing', 2: 'paused', 3: 'buffering', 5: 'cued' };

// I messaggi della pagina: uno stato del player o un errore con il suo codice numerico (anche 152 e 153).
export type MessaggioPlayer = { pronto: true } | { stato: string } | { errore: number };

export function messaggioPlayer(dati: string): MessaggioPlayer | null {
  let m: { tipo?: unknown; valore?: unknown; codice?: unknown };
  try {
    m = JSON.parse(dati);
  } catch {
    return null;
  }
  if (m?.tipo === 'pronto') return { pronto: true };
  if (m?.tipo === 'stato' && typeof m.valore === 'number' && STATI_PLAYER[m.valore]) return { stato: STATI_PLAYER[m.valore] };
  if (m?.tipo === 'errore' && typeof m.codice === 'number') return { errore: m.codice };
  return null;
}

export function testoErroreVideo(codice: number | null): string {
  return codice === null ? 'video non disponibile' : `video non disponibile (${codice})`;
}

export function comandoPlayer(play: boolean): string {
  return `if (window.player && player.${play ? 'playVideo' : 'pauseVideo'}) { player.${play ? 'playVideo' : 'pauseVideo'}(); } true;`;
}
