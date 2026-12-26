import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { StyleSheet, Text, ViewStyle } from 'react-native';
import { organica as o } from './tokens';

export function Azione({ testo, onPress, style }: { testo: string; onPress: () => void; style?: ViewStyle }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.azione, style, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={styles.testo}>{testo}</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  azione: { minHeight: 52, paddingVertical: 13, paddingHorizontal: 18, justifyContent: 'center', alignItems: 'center', backgroundColor: o.inchiostro, borderTopLeftRadius: 25, borderTopRightRadius: 30, borderBottomRightRadius: 24, borderBottomLeftRadius: 29 },
  testo: { color: o.blu, fontFamily: o.titolo, fontSize: 16, lineHeight: 24, letterSpacing: -0.2 }
});
