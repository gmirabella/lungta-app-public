import { PROMPT_SGUARDO, SYSTEM_PROMPT } from './prompt';
import { richiestaLetturaValida, chiediLetturaAlModello } from './letturaGiorno';
import { richiestaSintoniaValida, chiediSintoniaAlModello } from './sintonia';

export interface Env {
  LUNGTA_KEY: string;
  OPENROUTER_API_KEY: string;
  MODELLO: string;
  LIMITI: KVNamespace;
}

const oggetto = (x: unknown) => typeof x === 'object' && x !== null;

function richiestaValida(corpo: unknown): boolean {
  if (typeof corpo !== 'object' || corpo === null) return false;
  const { tipo, oggi, periodo, candidati } = corpo as { tipo?: unknown; oggi?: unknown; periodo?: unknown; candidati?: unknown };
  if (!oggetto(oggi)) return false;
  // Lo sguardo della luna piena non sceglie pratiche: servono solo il giorno e il periodo.
  if (tipo === 'sguardo') return oggetto(periodo);
  if (!Array.isArray(candidati) || candidati.length === 0) return false;
  return candidati.every(c => typeof c?.id === 'string' && typeof c?.nome === 'string');
}

const LIMITE_GIORNALIERO = 30;

// KV non è atomico: con richieste simultanee il limite può sforare di poco, accettabile per un solo utente.
async function consumaQuota(limiti: KVNamespace): Promise<boolean> {
  const chiave = `consiglio:${new Date().toISOString().slice(0, 10)}`;
  const usate = Number((await limiti.get(chiave)) ?? 0);
  if (usate >= LIMITE_GIORNALIERO) return false;
  await limiti.put(chiave, String(usate + 1), { expirationTtl: 2 * 24 * 60 * 60 });
  return true;
}

interface Consiglio {
  testo: string;
  praticaIds: string[];
}

// Il testo cita al massimo tre pratiche.
const MASSIMO_PRATICHE = 3;

// All'LLM arrivano solo i campi del contratto: nient'altro del corpo lascia il Worker.
const CAMPI_INOLTRATI = ['tipo', 'oggi', 'richiesta', 'periodo', 'candidati'] as const;

function soloCampiDelContratto(corpo: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(CAMPI_INOLTRATI.filter(k => corpo[k] !== undefined).map(k => [k, corpo[k]]));
}

interface Sguardo {
  osservazione: string;
  domanda: string;
}

async function chiediAlModello<T>(
  prompt: string,
  corpo: Record<string, unknown>,
  env: Env,
  valida: (dati: unknown) => T | null
): Promise<T | null> {
  try {
    const llm = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.MODELLO,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: JSON.stringify(soloCampiDelContratto(corpo)) }
        ]
      })
    });
    if (!llm.ok) return null;
    const dati = (await llm.json()) as { choices?: { message?: { content?: string } }[] };
    return valida(JSON.parse(dati.choices?.[0]?.message?.content ?? ''));
  } catch {
    return null;
  }
}

function consiglioValido(dati: unknown, candidate: Set<string>): Consiglio | null {
  if (typeof dati !== 'object' || dati === null) return null;
  const { testo, praticaIds } = dati as { testo?: unknown; praticaIds?: unknown };
  if (typeof testo !== 'string' || testo.trim() === '') return null;
  if (!Array.isArray(praticaIds) || praticaIds.length === 0 || praticaIds.length > MASSIMO_PRATICHE) return null;
  if (!praticaIds.every(id => typeof id === 'string' && candidate.has(id))) return null;
  return { testo, praticaIds };
}

function sguardoValido(dati: unknown): Sguardo | null {
  if (!oggetto(dati)) return null;
  const { osservazione, domanda } = dati as { osservazione?: unknown; domanda?: unknown };
  if (typeof osservazione !== 'string' || osservazione.trim() === '') return null;
  if (typeof domanda !== 'string' || domanda.trim() === '') return null;
  return { osservazione, domanda };
}

const vuota = (status: number) => new Response(null, { status });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/consiglio') {
      return vuota(404);
    }
    if (!env.LUNGTA_KEY || request.headers.get('X-Lungta-Key') !== env.LUNGTA_KEY) {
      return vuota(401);
    }
    let corpo: unknown;
    try {
      corpo = await request.json();
    } catch {
      return vuota(400);
    }
    if (oggetto(corpo) && (corpo as Record<string, unknown>).tipo === 'lettura_giorno') {
      if (!richiestaLetturaValida(corpo)) return vuota(400);
      if (!(await consumaQuota(env.LIMITI))) return vuota(429);
      const risposta = await chiediLetturaAlModello(corpo, env);
      return risposta ? Response.json(risposta) : vuota(502);
    }
    if (oggetto(corpo) && (corpo as Record<string, unknown>).tipo === 'sintonia') {
      if (!richiestaSintoniaValida(corpo)) return vuota(400);
      if (Object.values(corpo.candidati).every(c => c.length === 0)) {
        return Response.json({ versione: 2, tipo: 'sintonia', confermaId: corpo.confermaId, proposte: { corpo: null, mente: null, spirituale: null } });
      }
      if (!(await consumaQuota(env.LIMITI))) return vuota(429);
      const risposta = await chiediSintoniaAlModello(corpo, env);
      return risposta ? Response.json(risposta) : vuota(502);
    }
    if (!richiestaValida(corpo)) return vuota(400);

    if (!(await consumaQuota(env.LIMITI))) return vuota(429);

    const c = corpo as Record<string, unknown>;
    const risposta =
      c.tipo === 'sguardo'
        ? await chiediAlModello(PROMPT_SGUARDO, c, env, sguardoValido)
        : await chiediAlModello(SYSTEM_PROMPT, c, env, dati =>
            consiglioValido(dati, new Set((c.candidati as { id: string }[]).map(x => x.id)))
          );
    if (!risposta) return vuota(502);
    return Response.json(risposta);
  }
};
