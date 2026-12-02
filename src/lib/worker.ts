import * as SecureStore from 'expo-secure-store';

const WORKER_URL = process.env.EXPO_PUBLIC_WORKER_URL ?? '';
// Un paragrafo da un modello che ragiona può richiedere più di 10 s.
const TIMEOUT_MS = 30_000;
// Il testo dell'AI cita al massimo tre pratiche.
const MASSIMO_PRATICHE = 3;

export const CHIAVE_WORKER = 'lungta-worker-key';

export async function chiaveWorker(): Promise<string> {
  const salvata = await SecureStore.getItemAsync(CHIAVE_WORKER);
  return salvata ?? process.env.EXPO_PUBLIC_WORKER_KEY ?? '';
}

export interface RichiestaConsiglio {
  tipo?: 'giornaliero' | 'sguardo';
  oggi: {
    data: string;
    ora: 'mattina' | 'pomeriggio' | 'sera';
    luna: { fase: 'crescente' | 'calante'; giornoLunare: number };
    giornoSpeciale: string | null;
    puntoSolare: { prossimo: string; traGiorni: number } | null;
    qualitaCiclo: string | null;
    navaratri: boolean;
  };
  richiesta?: { stato?: string; zona?: string };
  periodo: {
    semina?: { tema?: string; testo?: string; piano?: string };
    // Tema del corso di yoga dell'utente, se l'ha scritto in Impostazioni.
    temaCorsoYoga?: string;
    squilibri: string[];
    minutiPerTipo: Record<string, number>;
    allenamenti: Record<string, number>;
  };
  candidati: Array<{
    id: string;
    nome: string;
    tradizione: string;
    tipo: string;
    durataMin?: number;
    durataMax?: number;
    punteggio: number;
    fonte: string;
  }>;
}

export interface RispostaConsiglio {
  testo: string;
  praticaIds: string[];
  ripiego: boolean;
  // Il Worker ha risposto 429: è esaurito il limite giornaliero.
  limite?: boolean;
}

export async function chiediConsiglio(richiesta: RichiestaConsiglio): Promise<RispostaConsiglio> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${WORKER_URL}/consiglio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lungta-Key': await chiaveWorker() },
      body: JSON.stringify(richiesta),
      signal: controller.signal
    });
    if (response.status === 429) return { ...ripiego(richiesta), limite: true };
    if (!response.ok) return ripiego(richiesta);
    const data = await response.json();
    return validaRisposta(data, richiesta) ?? ripiego(richiesta);
  } catch {
    return ripiego(richiesta);
  } finally {
    clearTimeout(timer);
  }
}

function validaRisposta(data: unknown, richiesta: RichiestaConsiglio): RispostaConsiglio | null {
  if (typeof data !== 'object' || data === null) return null;
  const { testo, praticaIds } = data as { testo?: unknown; praticaIds?: unknown };
  if (typeof testo !== 'string' || testo.trim() === '') return null;
  if (!Array.isArray(praticaIds) || praticaIds.length === 0 || praticaIds.length > MASSIMO_PRATICHE) return null;
  const candidate = new Set(richiesta.candidati.map(c => c.id));
  if (!praticaIds.every(id => typeof id === 'string' && candidate.has(id))) return null;
  return { testo, praticaIds, ripiego: false };
}

function ripiego(richiesta: RichiestaConsiglio): RispostaConsiglio {
  const prime = richiesta.candidati.slice(0, 3);
  return { testo: prime.map(c => c.nome).join(' · '), praticaIds: prime.map(c => c.id), ripiego: true };
}

// Sguardo della luna piena: nessuna candidata, il Worker restituisce osservazione e domanda.
export interface RichiestaSguardo {
  tipo: 'sguardo';
  oggi: RichiestaConsiglio['oggi'];
  periodo: RichiestaConsiglio['periodo'];
}

export interface RispostaSguardo {
  osservazione: string;
  domanda: string;
}

// Senza risposta valida restituisce null: lo sguardo si richiede alla prossima apertura di Oggi.
export async function chiediSguardo(richiesta: RichiestaSguardo): Promise<RispostaSguardo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${WORKER_URL}/consiglio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lungta-Key': await chiaveWorker() },
      body: JSON.stringify(richiesta),
      signal: controller.signal
    });
    if (!response.ok) return null;
    const { osservazione, domanda } = (await response.json()) as { osservazione?: unknown; domanda?: unknown };
    if (typeof osservazione !== 'string' || osservazione.trim() === '') return null;
    if (typeof domanda !== 'string' || domanda.trim() === '') return null;
    return { osservazione, domanda };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
