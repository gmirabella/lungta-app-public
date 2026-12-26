import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Asset } from 'expo-asset';
import { PulsanteTastiera } from '@/ui/PulsanteTastiera';
import { organica as o } from '@/ui/organica/tokens';

export function ComeLHoFatto() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [errore, setErrore] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const [erroreLettura, setErroreLettura] = useState(false);
  const [versione, setVersione] = useState(0);
  useEffect(() => {
    let attivo = true;
    setErroreLettura(false);
    const asset = Asset.fromModule(require('../contenuti/come-l-ho-fatto.generated.html'));
    asset.downloadAsync()
      .then(() => { if (attivo) setUri(asset.localUri ?? asset.uri); })
      .catch(() => { if (attivo) setErroreLettura(true); });
    return () => { attivo = false; };
  }, [versione]);
  return <View style={[styles.radice, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={styles.testata}>
      <PulsanteTastiera accessibilityRole="button" accessibilityLabel="Torna alle impostazioni" onPress={() => router.back()} style={styles.indietro}>
        <Text style={styles.freccia}>‹</Text>
      </PulsanteTastiera>
      <Text accessibilityRole="header" style={styles.titolo}>Come l’ho fatto</Text>
    </View>
    {errore && <Text accessibilityRole="alert" style={styles.errore}>Non è stato possibile aprire il collegamento.</Text>}
    {erroreLettura ? <PulsanteTastiera accessibilityRole="button" onPress={() => setVersione(v => v + 1)} style={styles.indietro}>
      <Text style={styles.errore}>Riprova ad aprire il racconto</Text>
    </PulsanteTastiera> : !uri ? <Text style={styles.errore}>Caricamento…</Text> : null}
    {uri && <WebView source={{ uri }} style={styles.radice}
      javaScriptEnabled={false} allowFileAccess allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} originWhitelist={['*']} setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={({ url }) => {
        if (url === 'about:blank' || url === uri || url.startsWith(uri + '#')) return true;
        if (/^https?:\/\//.test(url)) {
          setErrore(false);
          void Linking.openURL(url).catch(() => setErrore(true));
        }
        return false;
      }} />}
  </View>;
}
const styles = StyleSheet.create({
  radice: { flex: 1, backgroundColor: o.blu },
  testata: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8, paddingVertical: 8 },
  indietro: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  freccia: { fontSize: 32, color: o.inchiostro },
  titolo: { flex: 1, fontFamily: o.titolo, fontSize: 24, lineHeight: 30, color: o.inchiostro },
  errore: { paddingHorizontal: 18, paddingBottom: 8, color: o.inchiostro, fontFamily: o.font, fontSize: 14 },
});
