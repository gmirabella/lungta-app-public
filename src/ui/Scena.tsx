import { useId } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { percorsoLuna } from './luna';

const grana = require('./organica/grana-luna.png');
export function Scena({
  elongazione,
  lato = 200
}: {
  elongazione: number;
  lato?: number;
}) {
  const k = lato / 160;
  const id = useId().replace(/:/g, '');
  const fase = (elongazione % 360 + 360) % 360;
  const luce = percorsoLuna(elongazione, 80, 80, 72);
  return <View accessible accessibilityRole="image" accessibilityLabel={`Luna ${fase < 180 ? 'crescente' : 'calante'}`} style={styles.contenitore}>
      <View style={{ width: lato, height: lato }}>
        <Svg width="100%" height="100%" viewBox="0 0 160 160">
          <Defs>
            <RadialGradient id={`${id}ombra`} cx="35%" cy="25%" r="85%">
              <Stop offset="0" stopColor="#41657b" />
              <Stop offset="1" stopColor="#172e60" />
            </RadialGradient>
            <RadialGradient id={`${id}luce`} cx="40%" cy="25%" r="90%">
              <Stop offset="0" stopColor="#fbf4e6" />
              <Stop offset="0.65" stopColor="#eadbc1" />
              <Stop offset="1" stopColor="#c69043" />
            </RadialGradient>
            <ClipPath id={`${id}fase`}><Path d={luce} /></ClipPath>
          </Defs>
          <Circle cx="80" cy="80" r="72" fill={`url(#${id}ombra)`} />
          <G clipPath={`url(#${id}fase)`}>
            <Circle cx="80" cy="80" r="72" fill={`url(#${id}luce)`} />
          </G>
        </Svg>
        <View pointerEvents="none" style={[styles.texture, { left: 11.2 * k, top: 11.2 * k, width: 137.6 * k, height: 137.6 * k, borderRadius: 68.8 * k }]}><Image source={grana} resizeMode="repeat" style={styles.grana} /></View>
      </View>
    </View>;
}
const styles = StyleSheet.create({
  contenitore: {
    alignItems: 'center',

  },
  texture: {
    position: 'absolute',
    overflow: 'hidden',
    opacity: 0.75
  },
  grana: {
    width: '100%',
    height: '100%'
  }
});
