import { PulsanteTastiera as Pressable } from '@/ui/PulsanteTastiera';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Preset, presetRecenti } from '@/lib/preset';
import { Azione } from './organica/Azione';
import { organica as o } from './organica/tokens';
import { IconaFamiglia } from './IconaFamiglia';
import { Etichetta } from './Testi';
import { font, useTema } from './tema';

export function RipresaRapida({ organica = false }: { organica?: boolean }) {
  const tema = useTema();
  const router = useRouter();
  const [recenti, setRecenti] = useState<Preset[]>([]);

  useEffect(() => {
    let attivo = true;
    presetRecenti(3).then(elenco => {
      if (attivo) setRecenti(elenco);
    });
    return () => {
      attivo = false;
    };
  }, []);

  if (recenti.length === 0) return organica ? <Azione testo="Inizia la pratica" onPress={() => router.push('/pratica')} /> : null;

  return (
    <View style={organica ? undefined : styles.contenitore}>
      {!organica && <Etichetta>Ripresa rapida</Etichetta>}
      {(organica ? recenti.slice(0, 1) : recenti).map(p => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/pratica', params: { preset: p.id } })}
          style={[styles.voce, organica && styles.voceOrganica]}
        >
          <IconaFamiglia id={`famiglia-${p.famiglia ?? 'altro'}`} size={organica ? 55 : 32} coloriOriginali={organica} />
          <View style={{ flex: 1 }}><Text style={[styles.nome, { color: tema.inchiostro }, organica && styles.nomeOrganico]}>{p.nome}{organica && p.durataSec ? ` · ${Math.round(p.durataSec / 60)} minuti` : ''}</Text>{organica && <Text style={styles.nota}>Ultima pratica</Text>}</View>
          {!organica && p.durataSec ? (
            <Text style={[styles.durata, { color: tema.attenuato }]}>{`${Math.round(p.durataSec / 60)} min`}</Text>
          ) : null}
        </Pressable>
      ))}
      {organica && <Azione testo="Riprendi la pratica" onPress={() => router.push({ pathname: '/pratica', params: { preset: recenti[0].id } })} />}
    </View>
  );
}

const styles = StyleSheet.create({
  voceOrganica: { minHeight: 88, paddingTop: 4, paddingBottom: 24, gap: 16 },
  nomeOrganico: { fontFamily: o.semibold, fontSize: 16, color: o.inchiostro },
  nota: { fontFamily: o.font, color: o.attenuato, fontSize: 13, paddingTop: 3 },
  contenitore: { marginTop: 36 },
  voce: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  nome: { flex: 1, fontFamily: font.serif, fontSize: 17 },
  durata: { fontFamily: font.sans, fontSize: 13 }
});
