import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import palette from '../../design/icone/palette.json';
import { icone } from './icone.generated';
import { useTema } from './tema';
export function IconaFamiglia({
  id,
  size = 48,
  grana = true,
  coloriOriginali = false
}: {
  id: string;
  size?: number;
  grana?: boolean;
  coloriOriginali?: boolean;
}) {
  const tema = useTema();
  const colori: Record<string, string> = {
    ...(tema.scuro ? palette.notte : palette.alba)
  };
  if (tema.scuro && !['famiglia-tara', 'famiglia-sarasvati', 'app-lungta'].includes(id)) {
    colori.salvia = tema.colli[0];
    colori['salvia-ombra'] = '#245753';
  }
  const xml = (icone[id] ?? '').replace(/var\(--([^,]+),\s*([^\)]+)\)/g, (_, ruolo: string, fallback: string) => coloriOriginali ? fallback.trim() : colori[ruolo] ?? fallback);
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{
    width: size,
    height: size
  }}>
    <SvgXml xml={xml} width={size} height={size} />
    {grana && !coloriOriginali && <Image pointerEvents="none" source={require('../../design/icone/grana.png')} resizeMode="repeat" style={[StyleSheet.absoluteFill, {
      opacity: 0.07
    }]} />}
  </View>;
}
