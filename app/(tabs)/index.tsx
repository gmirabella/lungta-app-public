import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import { Oggi } from '@/schermate/Oggi';
import { chiaveGiorno } from '@/lib/data';
import { dataNelFuso } from '@/lib/calendarioUnificato';
import { luogoCorrente } from '@/lib/luogo';

export default function OggiRoute() {
  const [adesso, setAdesso] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    let fuso: string | undefined;
    let montato = true;
    const chiave = (data: Date) => `${chiaveGiorno(data)}|${fuso ? dataNelFuso(data, fuso) : ''}`;
    let giorno = chiave(new Date());
    let timer: ReturnType<typeof setTimeout>;
    let visibile = AppState.currentState == null || AppState.currentState === 'active';
    setAdesso(new Date());
    void luogoCorrente().then(luogo => {
      if (montato) { fuso = luogo.fuso; giorno = chiave(new Date()); }
    }).catch(() => {});
    const programma = () => {
      clearTimeout(timer);
      if (!visibile) return;
      const ora = new Date();
      // Controllo al prossimo minuto, senza ridisegnare la Home ogni minuto.
      timer = setTimeout(() => {
        const attuale = new Date();
        const nuovo = chiave(attuale);
        if (nuovo !== giorno) { giorno = nuovo; setAdesso(attuale); }
        programma();
      }, 60_000 - ora.getSeconds() * 1000 - ora.getMilliseconds() + 10);
    };
    const app = AppState.addEventListener('change', stato => {
      visibile = stato === 'active';
      if (visibile) {
        const attuale = new Date();
        giorno = chiave(attuale);
        setAdesso(attuale);
      }
      programma();
    });
    programma();
    return () => { montato = false; visibile = false; clearTimeout(timer); app.remove(); };
  }, []));
  return <Oggi adesso={adesso} />;
}
