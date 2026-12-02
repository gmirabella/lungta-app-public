import { Image, StyleSheet } from 'react-native';

const texture = require('./grana-scura.png');

export function Grana() {
  return (
    <Image
      accessible={false}
      importantForAccessibility="no"
      source={texture}
      resizeMode="repeat"
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      pointerEvents="none"
    />
  );
}
