import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ALLENAMENTI, allenamentiDelGiorno, alternaAllenamento, TipoAllenamento } from '@/lib/allenamenti';
import { font, useTema } from './tema';

export function Allenamenti({ giorno }: { giorno: string }) {
  const tema = useTema();
  const [registrati, setRegistrati] = useState<TipoAllenamento[]>([]);

  useEffect(() => {
    let attivo = true;
    allenamentiDelGiorno(giorno).then(tipi => {
      if (attivo) setRegistrati(tipi);
    });
    return () => {
      attivo = false;
    };
  }, [giorno]);

  async function alterna(tipo: TipoAllenamento) {
    const registrato = await alternaAllenamento(tipo, giorno);
    setRegistrati(attuali => (registrato ? [...attuali, tipo] : attuali.filter(t => t !== tipo)));
  }

  return (
    <View style={styles.riga}>
      {ALLENAMENTI.map(({ tipo, nome }) => {
        const attivo = registrati.includes(tipo);
        return (
          <Pressable
            key={tipo}
            accessibilityRole="button"
            accessibilityLabel={nome}
            accessibilityState={{ selected: attivo }}
            onPress={() => alterna(tipo)}
            style={[
              styles.bottone,
              { borderColor: attivo ? tema.accento : tema.linea, backgroundColor: attivo ? tema.accento : 'transparent' }
            ]}
          >
            <Text style={[styles.testo, { color: attivo ? tema.fondo : tema.attenuato }]}>{nome}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  riga: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 40 },
  bottone: { borderWidth: 1, borderRadius: 999, minHeight: 44, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 14 },
  testo: { fontFamily: font.sansMedio, fontSize: 13, letterSpacing: 0 }
});
