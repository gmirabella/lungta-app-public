import { z } from 'zod';

export const SEGNAPOSTO = 'CONTENUTO_DA_FORNIRE';

// Ogni campo accetta il segnaposto; valida.ts lo rifiuta nelle voci verificate.
const f = <T extends z.ZodType>(s: T) => z.union([s, z.literal(SEGNAPOSTO)]);
const testo = f(z.string());
const testi = f(z.array(z.string()));

export const tradizione = z.enum([
  'gelug_ngalso', 'ayurveda', 'medicina_tibetana', 'shakta_mahavidya', 'shivaismo',
  'medicina_cinese', 'yoga', 'jung', 'ancestrale', 'personale'
]);
export const famiglia = z.enum([
  'autoguarigione', 'tara', 'lalita', 'sarasvati', 'shiva', 'altro', 'respiro', 'yoga', 'corpo', 'ayurveda', 'timer'
]);
const stato = z.enum(['verificato', 'DA_VERIFICARE']);
const chakraNgalso = z.enum(['chakra-capo', 'chakra-gola', 'chakra-cuore', 'chakra-ombelico', 'chakra-segreto']);
const controindicazione = z.enum(['mestruazione', 'gravidanza', 'allattamento', 'postparto', 'stomaco_pieno', 'sera']);
const attivita = z.enum(['pacificare', 'accrescere', 'magnetizzare', 'irata']);
const tipoPratica = z.enum([
  'meditazione', 'mantra', 'autoguarigione', 'yoga_asana', 'kriya', 'pranayama', 'yoga_nidra', 'esercizio_corpo', 'drenaggio', 'rituale'
]);

const fonteBase = {
  testo,
  dettaglio: testo.optional(),
  url: testo.optional()
};
const fonte = z.strictObject({
  ...fonteBase,
  equivalenza_fonte: z.strictObject(fonteBase).optional()
});

const comune = { id: z.string(), fonte, stato };

const mantra = f(z.strictObject({
  testo,
  pronuncia: testo.optional(),
  traduzione: testo.optional(),
  mantri_ngalso: testi.optional(),
  variante_per_il_guru: testo.optional()
}));

const pratica = z.strictObject({
  tipo_voce: z.literal('pratica'),
  ...comune,
  nome: testo,
  nomiAlternativi: testi.optional(),
  traduzione: testo.optional(),
  tradizione: f(tradizione),
  famiglia: famiglia.optional(),
  tipo: f(tipoPratica),
  focus: f(z.array(z.enum(['mente', 'corpo']))),
  // Destinazioni editoriali del consiglio; non si deducono da tradizione o focus.
  ambitiConsiglio: z.array(z.enum(['corpo', 'mente', 'spirituale'])).optional(),
  durataMin: f(z.number()),
  durataMax: f(z.number()),
  istruzioni: testo.optional(),
  passi: f(z.array(z.strictObject({ nome: testo, durataSec: f(z.number()).optional(), nota: testo.optional() }))).optional(),
  link: testo.optional(),
  mediaId: testo.optional(),
  divinitaId: z.string().optional(),
  mantra: z.union([z.string(), mantra]).optional(),
  scopo_secondo_il_testo: testo.optional(),
  attivita: f(z.array(attivita)).optional(),
  chakraNgalso: f(z.array(chakraNgalso)).optional(),
  stati: testi.optional(),
  zone: testi.optional(),
  // Temi della semina della luna nuova a cui la pratica è collegata, solo con fonte.
  temi: testi.optional(),
  daEvitareIn: f(z.array(controindicazione)),
  richiedeTrasmissione: f(z.boolean()),
  richiedeIniziazione: f(z.boolean()),
  irata: f(z.boolean())
});

const divinita = z.strictObject({
  tipo_voce: z.literal('divinita'),
  ...comune,
  nome: testo,
  nomiAlternativi: testi.optional(),
  famiglia: famiglia.optional(),
  tradizione: f(tradizione),
  ordine_mahavidya: z.number().optional(),
  significato_del_nome: testo.optional(),
  qualita: testo,
  attivita: f(z.array(attivita)),
  mantra,
  iconografia: testo,
  periodo_dell_anno: testo.optional(),
  richiedeTrasmissione: f(z.boolean()),
  richiedeIniziazione: f(z.boolean()),
  irata: f(z.boolean())
});

const chakra = z.strictObject({
  tipo_voce: z.literal('chakra'),
  ...comune,
  id: chakraNgalso,
  nome: testo,
  ordine: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  elemento: f(z.enum(['spazio', 'acqua', 'terra', 'fuoco', 'aria'])),
  colore_luce: testo,
  loto: f(z.strictObject({ colore: testo, petali: f(z.number()) })),
  sillaba_seme: testo,
  mantra_elemento: testo,
  simbolo: testo,
  guaritore: f(z.strictObject({
    nome: testo, colore: testo, mudra: testo, mantra: testo, mantra_generazione: testo.optional(),
    iniziazione_nella_pratica: testo.optional(), lama: testo.optional()
  })),
  veleni: testi,
  aggregato: testo,
  reame: testo.optional(),
  umore_tibetano: testo,
  vento: testo,
  qualita_conferite: testi,
  zone_secondo_il_testo: testi.optional(),
  stati_secondo_il_testo: testi.optional()
});

const rimedio = z.strictObject({
  tipo_voce: z.literal('rimedio'),
  ...comune,
  nome: testo,
  tradizione: f(z.enum(['ayurveda', 'medicina_tibetana'])),
  tipo: f(z.enum(['tisana', 'massaggio', 'alimentazione', 'altro'])),
  squilibri: testi,
  istruzioni: testo,
  daEvitareIn: f(z.array(controindicazione)),
  fonte_sicurezza: fonte.optional()
});

const dosha = z.strictObject({
  tipo_voce: z.literal('dosha'),
  ...comune,
  nome: testo,
  nyepa_tibetano: testo.optional(),
  segni_di_aumento: testi,
  chakra: f(z.array(chakraNgalso))
});

const domandaSquilibrio = z.strictObject({
  tipo_voce: z.literal('domanda_squilibrio'),
  ...comune,
  testo,
  risposte: f(z.array(z.strictObject({ testo, squilibri: f(z.array(z.enum(['vata', 'pitta', 'kapha']))) })))
});

const etichettaStato = z.strictObject({
  tipo_voce: z.literal('etichetta_stato'),
  ...comune,
  nome: testo,
  chakra: f(z.array(chakraNgalso)),
  termini_nel_testo: testi.optional()
});

const etichettaZona = z.strictObject({
  tipo_voce: z.literal('etichetta_zona'),
  ...comune,
  nome: testo,
  chakra: f(z.array(chakraNgalso))
});

const data = f(z.string().regex(/^\d{4}-\d{2}-\d{2}$/));

const giornoSpeciale = z.strictObject({
  id: z.string(),
  nome: testo,
  tipo: z.enum(['ngalso', 'navaratri', 'solare']),
  data: data.optional(),
  da: data.optional(),
  a: data.optional(),
  fonte: fonte.optional()
}).refine(g => g.data !== undefined || (g.da !== undefined && g.a !== undefined), 'serve data, oppure da e a');

const calendario = z.strictObject({
  tipo_voce: z.literal('calendario'),
  id: z.string(),
  stato,
  periodo: testo,
  ricorrenze_mensili: z.array(z.strictObject({ giorno_lunare: z.number().int().min(1).max(30), nome: testo })).optional(),
  fonte_ricorrenze: fonte.optional(),
  voci: z.array(giornoSpeciale),
  fonte: fonte.optional()
}).refine(c => c.fonte !== undefined || c.voci.every(v => v.fonte !== undefined), {
  message: 'serve una fonte del calendario o una fonte per ogni voce',
  path: ['fonte']
});

const preset = z.strictObject({
  tipo_voce: z.literal('preset'),
  id: z.string(),
  nome: testo,
  famiglia: famiglia.optional(),
  durataSec: f(z.number()).optional(),
  praticaId: z.string().optional(),
  mediaId: testo.optional(),
  link: testo.optional(),
  campana: f(z.boolean()),
  modalita: z.enum(['timer', 'video', 'diretta']).optional(),
  stato
});

// Materiale di studio verificato, distinto da una sequenza eseguibile e dai consigli automatici.
const riferimento = z.strictObject({
  tipo_voce: z.literal('riferimento'),
  ...comune,
  nome: testo,
  tradizione: f(tradizione),
  famiglia,
  testo,
  letture: z.record(z.string(), testo).optional(),
  link: testo.optional()
});

export const voce = z.discriminatedUnion('tipo_voce', [
  pratica, divinita, chakra, rimedio, dosha, domandaSquilibrio, etichettaStato, etichettaZona, calendario, preset, riferimento
]);
export type Voce = z.infer<typeof voce>;
