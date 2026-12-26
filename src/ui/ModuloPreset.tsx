import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { linkWeb } from '@/lib/pratichePersonali';
import { Corpo } from './Testi';
import { DatiPreset, Famiglia, Preset } from '@/lib/preset';
import { Bottone } from './Bottone';
import { NOMI_FAMIGLIA, ORDINE_FAMIGLIE } from './famiglie';
import { font, useTema } from './tema';

export function ModuloPreset({
  iniziale,
  durataSec,
  onSalva,
  onElimina
}: {
  iniziale?: Preset;
  durataSec: number;
  onSalva: (dati: DatiPreset) => void;
  onElimina?: () => void;
}) {
  const tema = useTema();
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  const [campana, setCampana] = useState(iniziale?.campana ?? true);
  const [famiglia, setFamiglia] = useState<Famiglia | undefined>(iniziale?.famiglia);
  const [link, setLink] = useState(iniziale?.link ?? '');
  const [errore, setErrore] = useState(false);

  function salva() {
    if (!nome.trim()) return;
    if (link.trim() && !linkWeb(link.trim())) { setErrore(true); return; }
    setErrore(false);
    const { id: _id, link: _link, ...resto } = iniziale ?? ({} as Partial<Preset>);
    onSalva({ ...resto, nome: nome.trim(), durataSec, campana, modalita: 'timer', ...(link.trim() ? { link: link.trim() } : {}), ...(famiglia ? { famiglia } : {}) });
  }

  return (
    <View style={styles.modulo}>
      <TextInput
        accessibilityLabel="nome del preset"
        value={nome}
        onChangeText={setNome}
        placeholder="Nome"
        placeholderTextColor={tema.attenuato}
        style={[styles.campo, { color: tema.inchiostro, borderColor: tema.linea }]}
      />
      <TextInput accessibilityLabel="link esterno del preset" value={link} onChangeText={setLink}
        placeholder="Link YouTube o altro contenuto esterno (facoltativo)" autoCapitalize="none" autoCorrect={false} keyboardType="url"
        placeholderTextColor={tema.attenuato} style={[styles.campo, { color: tema.inchiostro, borderColor: tema.linea }]} />
      {errore && <Corpo attenuato>Il link deve iniziare con https:// o http://.</Corpo>}
      <View style={styles.riga}>
        <Bottone testo="campana" attivo={campana} onPress={() => setCampana(c => !c)} />
      </View>
      <View style={styles.riga}>
        {ORDINE_FAMIGLIE.map(f => (
          <Bottone key={f} testo={NOMI_FAMIGLIA[f]} attivo={f === famiglia} onPress={() => setFamiglia(f)} />
        ))}
      </View>
      <View style={styles.riga}>
        <Bottone testo="Salva" onPress={salva} />
        {onElimina && <Bottone testo="Elimina" onPress={onElimina} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  modulo: { marginTop: 24 },
  campo: { fontFamily: font.serif, fontSize: 17, borderBottomWidth: 1, paddingVertical: 8 },
  riga: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }
});
