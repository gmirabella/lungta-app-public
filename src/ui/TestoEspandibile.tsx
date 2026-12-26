import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { ReactNode, useState } from 'react';
import { StyleSheet, Text, TextLayoutEvent, TextStyle, View } from 'react-native';
import { organica as o } from './organica/tokens';

const RIGHE_VISIBILI = 4;

// Un paragrafo che supera 4 righe reali mostra le prime 4 e "il resto…", che lo apre sul posto.
// Le righe si misurano con onTextLayout sul testo intero, una volta per testo.
export function TestoEspandibile({ testo, children, style }: { testo: string; children: ReactNode; style?: TextStyle | TextStyle[] }) {
  const [misura, setMisura] = useState<{ testo: string; lungo: boolean } | null>(null);
  const [aperto, setAperto] = useState(false);
  const misurato = misura?.testo === testo;
  const chiuso = misurato && misura.lungo && !aperto;

  const alLayout = (e: TextLayoutEvent) => {
    if (misurato) return;
    setMisura({ testo, lungo: e.nativeEvent.lines.length > RIGHE_VISIBILI });
    setAperto(false);
  };

  return (
    <View>
      <Text testID="testo-espandibile" style={style} numberOfLines={chiuso ? RIGHE_VISIBILI : undefined} onTextLayout={alLayout}>
        {children}
      </Text>
      {chiuso ? (
        <Pressable accessibilityRole="button" accessibilityLabel="il resto…" onPress={() => setAperto(true)} hitSlop={8}>
          <Text style={styles.resto}>il resto…</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  resto: { color: o.attenuato, fontFamily: o.font, fontSize: 13, paddingTop: 8 }
});
