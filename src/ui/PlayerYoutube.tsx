import { ComponentType, Ref, useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';
import { comandoPlayer, htmlPlayer, messaggioPlayer, ORIGINE_EMBED } from '@/lib/youtube';

interface ComandiVista {
  injectJavaScript(codice: string): void;
}
// I tipi di classe di react-native-webview non combaciano con React 19: si usa la forma delle sue props.
const Vista = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<ComandiVista> }>;

// Player YouTube incorporato: pagina locale con l'IFrame API e origine dell'app (vedi htmlPlayer).
export function PlayerYoutube({ videoId, play, height, onChangeState, onError }: {
  videoId: string;
  play: boolean;
  height: number;
  onChangeState: (stato: string) => void;
  onError: (codice: number | null) => void;
}) {
  const vista = useRef<ComandiVista>(null);
  const pronto = useRef(false);
  // Finito il video resta fermo alla fine: il timer continua, ma play non lo fa ripartire.
  const finito = useRef(false);
  const comanda = (suona: boolean) => {
    if (pronto.current && !(suona && finito.current)) vista.current?.injectJavaScript(comandoPlayer(suona));
  };
  const source = useMemo(() => ({ html: htmlPlayer(videoId), baseUrl: ORIGINE_EMBED }), [videoId]);

  useEffect(() => comanda(play), [play]);
  // Il timer finito toglie il player: prima il video si mette in pausa.
  useEffect(() => {
    const istanza = vista.current;
    return () => {
      if (pronto.current) istanza?.injectJavaScript(comandoPlayer(false));
    };
  }, []);

  return (
    <View style={{ height, alignSelf: 'stretch' }}>
      <Vista
        ref={vista}
        source={source}
        originWhitelist={['*']}
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onMessage={(e: WebViewMessageEvent) => {
          const m = messaggioPlayer(e.nativeEvent.data);
          if (!m) return;
          if ('pronto' in m) {
            pronto.current = true;
            comanda(play);
          } else if ('errore' in m) onError(m.errore);
          else {
            if (m.stato === 'ended') finito.current = true;
            onChangeState(m.stato);
          }
        }}
        onError={() => onError(null)}
      />
    </View>
  );
}
