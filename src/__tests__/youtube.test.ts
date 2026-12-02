import { cambioDaYoutube, comandoPlayer, htmlPlayer, idYoutube, messaggioPlayer, ORIGINE_EMBED, sceltaAutoguarigione, testoErroreVideo } from '../lib/youtube';

describe('id del video YouTube', () => {
  it.each([
    ['https://www.youtube.com/watch?v=APUaYeRC8g8', 'APUaYeRC8g8'],
    ['https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s', 'FS5Tqcx9hCo'],
    ['https://www.youtube.com/watch?v=eBopONbgNpQ&list=RDeBopONbgNpQ&start_radio=1', 'eBopONbgNpQ'],
    ['https://m.youtube.com/watch?t=90&v=eBopONbgNpQ', 'eBopONbgNpQ'],
    ['https://youtu.be/APUaYeRC8g8?t=12', 'APUaYeRC8g8'],
    ['https://www.youtube.com/embed/APUaYeRC8g8', 'APUaYeRC8g8'],
    ['https://www.youtube.com/shorts/APUaYeRC8g8', 'APUaYeRC8g8'],
    ['https://www.youtube.com/live/APUaYeRC8g8?si=abc', 'APUaYeRC8g8'],
    ['https://music.youtube.com/watch?v=eBopONbgNpQ', 'eBopONbgNpQ']
  ])('%s → %s', (link, id) => {
    expect(idYoutube(link)).toBe(id);
  });

  it.each([
    'https://example.com/watch?v=APUaYeRC8g8',
    'https://www.youtube.com/watch?list=RDeBopONbgNpQ',
    'https://www.youtube.com/watch?v=corto',
    'non è un link',
    ''
  ])('%s non è un video', link => {
    expect(idYoutube(link)).toBeNull();
  });
});

describe('pausa tra player e timer', () => {
  it('la pausa e il play toccati sul player diventano pausa e ripresa del timer', () => {
    expect(cambioDaYoutube('paused', false)).toBe('pausa');
    expect(cambioDaYoutube('playing', true)).toBe('ripresa');
  });

  it('gli stati già allineati o di passaggio non cambiano nulla', () => {
    expect(cambioDaYoutube('paused', true)).toBeNull();
    expect(cambioDaYoutube('playing', false)).toBeNull();
    expect(cambioDaYoutube('buffering', false)).toBeNull();
    expect(cambioDaYoutube('unstarted', false)).toBeNull();
    expect(cambioDaYoutube('ended', false)).toBeNull();
  });
});

describe('scelta tra corta e lunga', () => {
  const corto = { id: 'c', nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', durataSec: 900, link: 'https://www.youtube.com/watch?v=APUaYeRC8g8', campana: true };
  const lungo = { id: 'l', nome: 'Autoguarigione II · lungo', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', durataSec: 1800, link: 'https://www.youtube.com/watch?v=FS5Tqcx9hCo&t=4s', campana: true };
  const tara = { id: 't', nome: 'Tara Verde · mantra', famiglia: 'tara' as const, durataSec: 600, link: 'https://www.youtube.com/watch?v=eBopONbgNpQ', campana: true };
  const senzaLink = { id: 's', nome: 'Autoguarigione · solo timer', famiglia: 'autoguarigione' as const, durataSec: 600, campana: true };

  it('tra le Autoguarigioni con un video, la più breve è la corta e la più lunga è la lunga', () => {
    expect(sceltaAutoguarigione([tara, lungo, senzaLink, corto])).toEqual({ corta: corto, lunga: lungo });
  });

  it('con una sola Autoguarigione con video non c’è nulla da scegliere', () => {
    expect(sceltaAutoguarigione([corto, tara])).toEqual({});
  });
});

describe('scelta tra corta e lunga, solo dal seme', () => {
  const corto = { id: 'c', nome: 'Autoguarigione II · corto', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', durataSec: 900, link: 'https://www.youtube.com/watch?v=APUaYeRC8g8', campana: true };
  const lungo = { id: 'l', nome: 'Autoguarigione II · lungo', famiglia: 'autoguarigione' as const, praticaId: 'autoguarigione-ngalso-ii', durataSec: 1800, link: 'https://www.youtube.com/watch?v=FS5Tqcx9hCo', campana: true };
  const mia = { id: 'm', nome: 'La mia Autoguarigione', famiglia: 'autoguarigione' as const, durataSec: 300, link: 'https://www.youtube.com/watch?v=mioVideo123', campana: true };

  it('un’Autoguarigione creata dall’utente non entra nella scelta', () => {
    expect(sceltaAutoguarigione([mia, corto, lungo])).toEqual({ corta: corto, lunga: lungo });
  });

  it('il seme rinominato si riconosce dalla pratica', () => {
    const rinominato = { ...corto, nome: 'Autoguarigione breve' };
    expect(sceltaAutoguarigione([rinominato, lungo, mia])).toEqual({ corta: rinominato, lunga: lungo });
  });
});

describe('pagina del player incorporato', () => {
  it('l’origine è quella dell’app, non youtube.com né un host di terzi', () => {
    expect(ORIGINE_EMBED).toBe('https://com.example.lungta');
  });

  it('carica il video con origin e widget_referrer coerenti con l’origine della pagina', () => {
    const html = htmlPlayer('eBopONbgNpQ');
    expect(html).toContain("videoId: 'eBopONbgNpQ'");
    expect(html).toContain(`origin: '${ORIGINE_EMBED}'`);
    expect(html).toContain(`widget_referrer: '${ORIGINE_EMBED}'`);
    expect(html).toContain('playsinline: 1');
    expect(html).toContain('enablejsapi: 1');
    expect(html).toContain('<meta name="referrer" content="strict-origin-when-cross-origin">');
    expect(html).toContain('https://www.youtube.com/iframe_api');
  });

  it('un id non valido non entra nella pagina', () => {
    expect(() => htmlPlayer("x'); alert(1); ('")).toThrow();
  });
});

describe('messaggi dal player', () => {
  it('gli stati del player diventano gli stati noti', () => {
    expect(messaggioPlayer(JSON.stringify({ tipo: 'stato', valore: 1 }))).toEqual({ stato: 'playing' });
    expect(messaggioPlayer(JSON.stringify({ tipo: 'stato', valore: 2 }))).toEqual({ stato: 'paused' });
    expect(messaggioPlayer(JSON.stringify({ tipo: 'stato', valore: 3 }))).toEqual({ stato: 'buffering' });
    expect(messaggioPlayer(JSON.stringify({ tipo: 'stato', valore: 0 }))).toEqual({ stato: 'ended' });
  });

  it('gli errori portano il loro codice numerico, anche 152 e 153', () => {
    expect(messaggioPlayer(JSON.stringify({ tipo: 'errore', codice: 153 }))).toEqual({ errore: 153 });
    expect(messaggioPlayer(JSON.stringify({ tipo: 'errore', codice: 101 }))).toEqual({ errore: 101 });
  });

  it('il player pronto si riconosce', () => {
    expect(messaggioPlayer(JSON.stringify({ tipo: 'pronto' }))).toEqual({ pronto: true });
  });

  it('un messaggio estraneo o rotto si ignora', () => {
    expect(messaggioPlayer('non json')).toBeNull();
    expect(messaggioPlayer(JSON.stringify({ tipo: 'altro' }))).toBeNull();
  });

  it('il testo dell’errore mostra il codice, se c’è', () => {
    expect(testoErroreVideo(153)).toBe('video non disponibile (153)');
    expect(testoErroreVideo(null)).toBe('video non disponibile');
  });

  it('play e pausa diventano comandi per il player della pagina', () => {
    expect(comandoPlayer(true)).toContain('playVideo()');
    expect(comandoPlayer(false)).toContain('pauseVideo()');
  });
});
