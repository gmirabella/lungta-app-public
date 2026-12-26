import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { elencaPreset, Preset, semeSeVuota } from '@/lib/preset';
import { IconaFamiglia } from './IconaFamiglia';
import { NOMI_FAMIGLIA, ORDINE_FAMIGLIE } from './famiglie';
import { font, useTema } from './tema';

export function ElencoPreset({ onScegli, versione = 0 }: { onScegli: (p: Preset) => void; versione?: number }) {
  const tema = useTema();
  const [preset, setPreset] = useState<Preset[]>([]);

  useEffect(() => {
    let attivo = true;
    (async () => {
      await semeSeVuota();
      const elenco = await elencaPreset();
      if (attivo) setPreset(elenco);
    })();
    return () => {
      attivo = false;
    };
  }, [versione]);

  const gruppi = ORDINE_FAMIGLIE.map(famiglia => ({
    famiglia,
    voci: preset.filter(p => (p.famiglia ?? 'altro') === famiglia)
  })).filter(g => g.voci.length > 0);

  return (
    <View>
      {gruppi.map(({ famiglia, voci }) => (
        <View key={famiglia} style={styles.gruppo}>
          <View style={styles.testa}>
            <IconaFamiglia id={`famiglia-${famiglia}`} size={36} />
            <Text style={[styles.famiglia, { color: tema.attenuato }]}>{NOMI_FAMIGLIA[famiglia]}</Text>
          </View>
          {voci.map(p => (
            <Pressable key={p.id} onPress={() => onScegli(p)} accessibilityRole="button" style={styles.voce}>
              <Text style={[styles.nome, { color: tema.inchiostro }]}>{p.nome}</Text>
              {p.durataSec ? (
                <Text style={[styles.durata, { color: tema.attenuato }]}>{`${Math.round(p.durataSec / 60)} min`}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gruppo: { marginTop: 24 },
  testa: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  famiglia: { fontFamily: font.sansMedio, fontSize: 14 },
  voce: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, paddingLeft: 48 },
  nome: { fontFamily: font.sansMedio, fontSize: 17 },
  durata: { fontFamily: font.sans, fontSize: 13 }
});
