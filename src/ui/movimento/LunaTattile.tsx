import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Scena } from '../Scena';
import { MOVIMENTO } from './costanti';
import { Particelle } from './Particelle';

// La luna con il suo pulviscolo: al tocco si raccoglie e soffia le particelle verso l'esterno.
export function LunaTattile({ elongazione, seme = 1 }: { elongazione: number; seme?: number }) {
  const fermo = useReducedMotion();
  const scala = useSharedValue(1);
  const soffio = useSharedValue(0);
  const stile = useAnimatedStyle(() => ({ transform: [{ scale: scala.value }] }));
  const tocca = () => {
    if (fermo) return;
    scala.value = withSequence(withTiming(MOVIMENTO.luna.scalaAlTocco, { duration: 120 }), withSpring(1, { damping: 9, stiffness: 140 }));
    soffio.value = withSequence(withTiming(1, { duration: 260 }), withTiming(0, { duration: 1800 }));
  };
  const lato = MOVIMENTO.luna.lato;
  return (
    <View style={[styles.area, { height: lato + 80 }]}>
      <Particelle seme={seme} soffio={soffio} />
      <Pressable testID="luna-tattile" accessible={false} onPress={tocca}>
        <Animated.View style={stile}>
          <Scena elongazione={elongazione} lato={lato} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { alignItems: 'center', justifyContent: 'center' }
});
