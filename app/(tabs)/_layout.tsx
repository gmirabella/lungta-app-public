import { View, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs, usePathname } from 'expo-router';
import { MondoApp } from '@/ui/organica/Mondo';
import { organica as o } from '@/ui/organica/tokens';
import { useSchermoCompatto } from '@/ui/useSchermoCompatto';
import { PulsanteTastiera } from '@/ui/PulsanteTastiera';
import type { ComponentRef, Ref } from 'react';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const percorso = usePathname();
  const { compatto, altezzaTab } = useSchermoCompatto();
  return <MondoApp percorso={percorso}>{timer => (
    <Tabs screenOptions={{
      headerShown: false, animation: 'none', sceneStyle: { backgroundColor: 'transparent' },
      tabBarHideOnKeyboard: true,
      tabBarButton: ({ ref, ...props }) => <PulsanteTastiera {...props} ref={ref as Ref<ComponentRef<typeof PulsanteTastiera>>} />,
      tabBarIcon: () => null, tabBarIconStyle: { display: 'none' },
      tabBarStyle: timer ? { display: 'none' } : {
        backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0,
        height: altezzaTab + insets.bottom, paddingTop: compatto ? 4 : 30, paddingBottom: (compatto ? 8 : 22) + insets.bottom
      },
      tabBarLabel: ({ focused, children }) => <View style={styles.voce}>
        <View style={[styles.punto, { opacity: focused ? 1 : 0 }]} />
        <Text style={[styles.testo, { color: focused ? o.inchiostro : o.attenuato, fontFamily: focused ? o.titolo : o.font }]}>{children}</Text>
      </View>
    }}>
      <Tabs.Screen name="index" options={{ title: 'Oggi' }} />
      <Tabs.Screen name="pratica" options={{ title: 'Pratica' }} />
      <Tabs.Screen name="archivio" options={{ title: 'Archivio' }} />
      <Tabs.Screen name="percorso" options={{ title: 'Percorso' }} />
    </Tabs>
  )}</MondoApp>;
}
const styles = StyleSheet.create({
  voce: { alignItems: 'center', justifyContent: 'center', minHeight: 44, gap: 4 },
  punto: { width: 5, height: 5, borderRadius: 3, backgroundColor: o.inchiostro },
  testo: { fontSize: 12 }
});
