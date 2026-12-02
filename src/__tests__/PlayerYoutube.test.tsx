import { act, render, screen } from '@testing-library/react-native';
import * as webview from 'react-native-webview';
import { PlayerYoutube } from '../ui/PlayerYoutube';
import { ORIGINE_EMBED } from '../lib/youtube';

const inietta = (webview as unknown as { injectJavaScript: jest.Mock }).injectJavaScript;
const vista = () => screen.getByTestId('webview').props;
const invia = (m: object) => vista().onMessage({ nativeEvent: { data: JSON.stringify(m) } });

beforeEach(() => inietta.mockClear());

it('carica la pagina locale con l’origine dell’app come base, così YouTube riceve un Referer valido', async () => {
  await render(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={() => {}} onError={() => {}} />);

  expect(vista().source.baseUrl).toBe(ORIGINE_EMBED);
  expect(vista().source.html).toContain("videoId: 'eBopONbgNpQ'");
  expect(vista()).toMatchObject({ javaScriptEnabled: true, allowsInlineMediaPlayback: true, mediaPlaybackRequiresUserAction: false });
});

it('play e pausa arrivano al player quando è pronto e quando cambiano', async () => {
  const { rerender } = await render(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={() => {}} onError={() => {}} />);
  await act(async () => invia({ tipo: 'pronto' }));
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('playVideo()');

  await rerender(<PlayerYoutube videoId="eBopONbgNpQ" play={false} height={200} onChangeState={() => {}} onError={() => {}} />);
  expect(inietta.mock.calls.at(-1)?.[0]).toContain('pauseVideo()');
});

it('gli stati e gli errori del player arrivano con il loro valore, codice compreso', async () => {
  const onChangeState = jest.fn();
  const onError = jest.fn();
  await render(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={onChangeState} onError={onError} />);
  await act(async () => {
    invia({ tipo: 'stato', valore: 2 });
    invia({ tipo: 'errore', codice: 153 });
    vista().onMessage({ nativeEvent: { data: 'rumore' } });
  });

  expect(onChangeState).toHaveBeenCalledWith('paused');
  expect(onError).toHaveBeenCalledWith(153);
});

it('un errore della WebView stessa arriva come errore senza codice del player', async () => {
  const onError = jest.fn();
  await render(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={() => {}} onError={onError} />);
  await act(async () => vista().onError({ nativeEvent: { code: -2 } }));
  expect(onError).toHaveBeenCalledWith(null);
});

it('finito il video, play e pausa del timer non lo fanno ripartire', async () => {
  const onError = jest.fn();
  const { rerender } = await render(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={() => {}} onError={onError} />);
  await act(async () => {
    invia({ tipo: 'pronto' });
    invia({ tipo: 'stato', valore: 0 });
  });
  inietta.mockClear();

  await rerender(<PlayerYoutube videoId="eBopONbgNpQ" play={false} height={200} onChangeState={() => {}} onError={onError} />);
  await rerender(<PlayerYoutube videoId="eBopONbgNpQ" play height={200} onChangeState={() => {}} onError={onError} />);

  expect(inietta.mock.calls.some(([c]) => String(c).includes('playVideo()'))).toBe(false);
  expect(onError).not.toHaveBeenCalled();
});
