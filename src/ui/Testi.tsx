import { ReactNode } from 'react';
import { StyleSheet, Text, TextStyle } from 'react-native';
import { font, useTema } from './tema';

export function Etichetta({ children }: { children: ReactNode }) {
  const tema = useTema();
  return <Text style={[styles.etichetta, { color: tema.attenuato }]}>{children}</Text>;
}

export function Titolo({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const tema = useTema();
  return <Text style={[styles.titolo, { color: tema.inchiostro }, style]}>{children}</Text>;
}

export function Corpo({
  children,
  attenuato,
  style,
  accessibilityLabel
}: {
  children: ReactNode;
  attenuato?: boolean;
  style?: TextStyle;
  accessibilityLabel?: string;
}) {
  const tema = useTema();
  return (
    <Text accessibilityLabel={accessibilityLabel} style={[styles.corpo, { color: attenuato ? tema.attenuato : tema.inchiostro }, style]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  etichetta: { fontFamily: font.sansMedio, fontSize: 14, letterSpacing: 0 },
  titolo: { fontFamily: font.serif, fontSize: 31, lineHeight: 42, letterSpacing: -0.4 },
  corpo: { fontFamily: font.sans, fontSize: 17, lineHeight: 28 }
});
