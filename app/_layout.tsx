import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_400Regular_Italic } from '@expo-google-fonts/lora/400Regular_Italic';
import { NunitoSans_400Regular } from '@expo-google-fonts/nunito-sans/400Regular';
import { NunitoSans_500Medium } from '@expo-google-fonts/nunito-sans/500Medium';
import { NunitoSans_700Bold } from '@expo-google-fonts/nunito-sans/700Bold';
import { NunitoSans_600SemiBold } from '@expo-google-fonts/nunito-sans/600SemiBold';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { inizializzaKnowledge } from '@/lib/kb';
import { useTema } from '@/ui/tema';

export default function RootLayout() {
  const tema = useTema();
  useEffect(() => {
    inizializzaKnowledge().catch(e => console.warn('Knowledge base non caricata', e));
  }, []);
  const [pronti] = useFonts({ Lora_400Regular, Lora_400Regular_Italic, NunitoSans_400Regular, NunitoSans_500Medium, NunitoSans_600SemiBold, NunitoSans_700Bold });
  if (!pronti) return null;
  return (
    <>
      <StatusBar barStyle={tema.scuro ? 'light-content' : 'dark-content'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tema.fondo } }} />
    </>
  );
}
