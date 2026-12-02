import { connessioneCiclo } from './connessione';

export type Tradizione =
  | 'gelug_ngalso' | 'ayurveda' | 'medicina_tibetana' | 'shakta_mahavidya' | 'shivaismo'
  | 'medicina_cinese' | 'yoga' | 'jung' | 'ancestrale' | 'personale';

export const TRADIZIONI: { id: Tradizione; nome: string }[] = [
  { id: 'gelug_ngalso', nome: 'Gelug NgalSo' },
  { id: 'medicina_tibetana', nome: 'Medicina tibetana' },
  { id: 'ayurveda', nome: 'Ayurveda' },
  { id: 'yoga', nome: 'Yoga' },
  { id: 'shakta_mahavidya', nome: 'Śākta e Mahāvidyā' },
  { id: 'shivaismo', nome: 'Shivaismo' },
  { id: 'medicina_cinese', nome: 'Medicina cinese' },
  { id: 'jung', nome: 'Jung' },
  { id: 'ancestrale', nome: 'Ancestrale' },
  { id: 'personale', nome: 'Personale' }
];

export type Dosha = 'vata' | 'pitta' | 'kapha';
export interface CostituzioneAyurveda {
  prevalente: Dosha;
  secondario?: Dosha;
}

export interface Impostazioni {
  durataCiclo: number;
  durataFlusso: number;
  cercandoAttivamente: boolean;
  tradizioniAttive: Tradizione[];
  // Tema del corso di yoga in studio, scritto dall'utente: parte vuoto, mai precompilato.
  temaCorsoYoga: string;
  costituzioneAyurveda?: CostituzioneAyurveda;
}

export const IMPOSTAZIONI_PREDEFINITE: Impostazioni = {
  durataCiclo: 28,
  durataFlusso: 5,
  cercandoAttivamente: false,
  tradizioniAttive: TRADIZIONI.map(t => t.id),
  temaCorsoYoga: ''
};

export async function leggiImpostazioni(): Promise<Impostazioni> {
  const db = await connessioneCiclo();
  const riga = await db.getFirstAsync<{ valori: string }>('SELECT valori FROM impostazioni WHERE id = 1');
  if (!riga) return IMPOSTAZIONI_PREDEFINITE;
  return { ...IMPOSTAZIONI_PREDEFINITE, ...JSON.parse(riga.valori) };
}

export async function salvaImpostazioni(modifiche: Partial<Impostazioni>): Promise<Impostazioni> {
  const nuove = { ...(await leggiImpostazioni()), ...modifiche };
  const db = await connessioneCiclo();
  await db.runAsync(
    'INSERT INTO impostazioni (id, valori) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET valori = excluded.valori',
    [JSON.stringify(nuove)]
  );
  return nuove;
}
