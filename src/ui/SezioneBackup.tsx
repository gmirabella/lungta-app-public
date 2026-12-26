import { CampoTesto as TextInput } from '@/ui/CampoTesto';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { creaBackup, ripristinaBackup } from '@/lib/backup/backup';
import { ErroreBackup } from '@/lib/backup/cifra';
import { leggiFileBackup, salvaFileBackup } from '@/lib/backup/file';
import { Bottone } from './Bottone';
import { Corpo, Etichetta } from './Testi';
import { font, useTema } from './tema';

const LUNGHEZZA_MINIMA = 8;

export function SezioneBackup({ dopoRipristino }: { dopoRipristino?: () => void }) {
  const tema = useTema();
  const [passphrase, setPassphrase] = useState('');
  const [messaggio, setMessaggio] = useState<string | null>(null);
  const [occupato, setOccupato] = useState(false);

  const esegui = async (azione: () => Promise<string | null>) => {
    if (occupato) return;
    if (passphrase.length < LUNGHEZZA_MINIMA) {
      setMessaggio(`Serve una passphrase di almeno ${LUNGHEZZA_MINIMA} caratteri.`);
      return;
    }
    setOccupato(true);
    setMessaggio('Un momento…');
    try {
      const esito = await azione();
      setMessaggio(esito);
    } catch (e) {
      setMessaggio(e instanceof ErroreBackup ? e.message : 'Operazione non riuscita.');
    } finally {
      setOccupato(false);
    }
  };

  const esporta = () =>
    esegui(async () => {
      await salvaFileBackup(await creaBackup(passphrase));
      setPassphrase('');
      return 'Backup salvato.';
    });

  const ripristina = () =>
    esegui(async () => {
      const contenuto = await leggiFileBackup();
      if (contenuto === null) return null;
      await ripristinaBackup(contenuto, passphrase);
      setPassphrase('');
      dopoRipristino?.();
      return 'Dati ripristinati.';
    });

  return (
    <View style={styles.sezione}>
      <Etichetta>Backup</Etichetta>
      <Corpo attenuato style={styles.nota}>
        Un file cifrato con tutti i tuoi dati. Senza la passphrase non si apre: non viene salvata da nessuna parte. Il ripristino sostituisce i dati presenti sul telefono.
      </Corpo>
      <TextInput
        accessibilityLabel="Passphrase del backup"
        value={passphrase}
        onChangeText={setPassphrase}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Passphrase"
        placeholderTextColor={tema.attenuato}
        style={[styles.campo, { borderColor: tema.linea, color: tema.inchiostro }]}
      />
      <View style={styles.azioni}>
        <Bottone testo="Esporta backup" onPress={esporta} />
        <Bottone testo="Ripristina backup" onPress={ripristina} />
      </View>
      {messaggio ? <Corpo attenuato style={styles.nota}>{messaggio}</Corpo> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sezione: { marginTop: 36 },
  nota: { fontSize: 14, lineHeight: 21, marginTop: 10 },
  campo: { borderWidth: 1, borderRadius: 16, borderCurve: 'continuous', minHeight: 48, paddingHorizontal: 16, marginTop: 16, fontFamily: font.sans, fontSize: 16 },
  azioni: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 }
});
