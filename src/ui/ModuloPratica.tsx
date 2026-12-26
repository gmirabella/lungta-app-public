import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { cosaManca, DatiPraticaPersonale, NOMI_TIPO, TipoPratica } from '@/lib/pratichePersonali';
import { Famiglia } from '@/lib/preset';
import { Bottone } from './Bottone';
import { NOMI_FAMIGLIA, ORDINE_FAMIGLIE } from './famiglie';
import { Corpo } from './Testi';
import { font, useTema } from './tema';

const TIPI = Object.keys(NOMI_TIPO) as TipoPratica[];
// Il timer libero non è una famiglia di schede.
const FAMIGLIE = ORDINE_FAMIGLIE.filter(f => f !== 'timer');

export function ModuloPratica({ onSalva }: { onSalva: (dati: DatiPraticaPersonale) => Promise<void> }) {
  const tema = useTema();
  const [nome, setNome] = useState('');
  const [minuti, setMinuti] = useState('');
  const [istruzioni, setIstruzioni] = useState('');
  const [link, setLink] = useState('');
  const [tipo, setTipo] = useState<TipoPratica>('meditazione');
  const [famiglia, setFamiglia] = useState<Famiglia | undefined>();
  const [avviso, setAvviso] = useState<string | null>(null);

  async function salva() {
    const dati: DatiPraticaPersonale = {
      nome: nome.trim(), tipo, durataMin: Number(minuti),
      ...(istruzioni.trim() ? { istruzioni: istruzioni.trim() } : {}),
      ...(link.trim() ? { link: link.trim() } : {}),
      ...(famiglia ? { famiglia } : {})
    };
    const manca = cosaManca(dati);
    setAvviso(manca);
    if (manca) return;
    try {
      await onSalva(dati);
    } catch {
      setAvviso('Non è stato possibile salvare la pratica.');
    }
  }

  const campo = [styles.campo, { color: tema.inchiostro, borderColor: tema.linea }];
  return (
    <View style={styles.modulo}>
      <TextInput accessibilityLabel="nome della pratica" value={nome} onChangeText={setNome} placeholder="Nome"
        placeholderTextColor={tema.attenuato} style={campo} />
      <TextInput accessibilityLabel="durata in minuti" value={minuti} onChangeText={setMinuti} placeholder="Minuti"
        keyboardType="number-pad" placeholderTextColor={tema.attenuato} style={campo} />
      <TextInput accessibilityLabel="istruzioni" value={istruzioni} onChangeText={setIstruzioni} placeholder="Istruzioni, se servono"
        multiline placeholderTextColor={tema.attenuato} style={campo} />
      <TextInput accessibilityLabel="link" value={link} onChangeText={setLink} placeholder="Link, se c'è"
        autoCapitalize="none" keyboardType="url" placeholderTextColor={tema.attenuato} style={campo} />
      <View style={styles.riga}>
        {TIPI.map(t => <Bottone key={t} testo={NOMI_TIPO[t]} attivo={t === tipo} onPress={() => setTipo(t)} />)}
      </View>
      <View style={styles.riga}>
        {FAMIGLIE.map(f => <Bottone key={f} testo={NOMI_FAMIGLIA[f]} etichetta={`famiglia ${NOMI_FAMIGLIA[f]}`} attivo={f === famiglia} onPress={() => setFamiglia(f)} />)}
      </View>
      {avviso ? <Corpo attenuato>{avviso}</Corpo> : null}
      <View style={styles.riga}>
        <Bottone testo="Salva" onPress={salva} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  modulo: { marginTop: 24 },
  campo: { fontFamily: font.serif, fontSize: 17, borderBottomWidth: 1, paddingVertical: 8, marginTop: 8 },
  riga: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }
});
