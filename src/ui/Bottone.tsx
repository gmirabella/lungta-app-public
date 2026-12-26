import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { StyleSheet, Text } from 'react-native';
import { font, useTema } from './tema';

export function Bottone({ testo, onPress, etichetta, attivo }: { testo: string; onPress: () => void; etichetta?: string; attivo?: boolean }) {
  const tema = useTema();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etichetta ?? testo}
      accessibilityState={{ selected: !!attivo }}
      style={({ pressed }) => [styles.bottone, { opacity: pressed ? 0.65 : 1, borderColor: attivo ? tema.accento : tema.linea, backgroundColor: attivo ? tema.accento : tema.lunaLuce + '12' }]}
    >
      <Text style={[styles.testo, { color: attivo ? tema.fondo : tema.inchiostro }]}>{testo}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bottone: { borderWidth: 1, borderRadius: 16, borderCurve: 'continuous', minHeight: 48, maxWidth: '100%', flexShrink: 1, justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 20, alignSelf: 'flex-start' },
  testo: { fontFamily: font.sansMedio, fontSize: 14, letterSpacing: 0 }
});
