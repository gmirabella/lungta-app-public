import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { leggiPreset, Preset } from '@/lib/preset';
import { Pratica } from '@/schermate/Pratica';

export default function PraticaRoute() {
  // avvio è un segno che cambia a ogni avvio da una scheda: il preset si rilegge anche se l'id è lo stesso.
  const { preset: idPreset, avvio } = useLocalSearchParams<{ preset?: string; avvio?: string }>();
  const [preset, setPreset] = useState<Preset | undefined>();

  useEffect(() => {
    if (!idPreset) return;
    let attivo = true;
    leggiPreset(idPreset).then(p => {
      if (attivo && p) setPreset(p);
    });
    return () => {
      attivo = false;
    };
  }, [idPreset, avvio]);

  return <Pratica preset={preset} />;
}
