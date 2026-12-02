import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Percorso } from '@/schermate/Percorso';

export default function PercorsoRoute() {
  const [adesso, setAdesso] = useState(() => new Date());
  // La tab resta montata: al ritorno in primo piano il giorno può essere cambiato.
  useFocusEffect(useCallback(() => setAdesso(new Date()), []));
  return <Percorso adesso={adesso} />;
}
