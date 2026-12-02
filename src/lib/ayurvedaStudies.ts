import { chiaveGiorno } from './data';
import type { CostituzioneAyurveda, Dosha } from './impostazioni';
import { significatoVerificato } from './letturaDelCielo';
import { rtuRosenbergTra } from './rtuRosenberg';
import type { ScelteSintonia } from './sintonia';

export const NOMI_DOSHA: Record<Dosha, string> = { vata: 'Vata', pitta: 'Pitta', kapha: 'Kapha' };

const DOMANDE_EMOZIONI: Record<string, string> = {
  'stato-ansia': 'Che cosa sta chiedendo tutta la mia attenzione? Quale piccola cosa posso fare nei prossimi cinque minuti?',
  'stato-attaccamento': 'Quando cerco una risposta dall’altra persona, che cosa spero di ricevere? Che cosa posso darmi adesso?',
  'stato-confusione': 'Quale parte è chiara anche se il resto è ancora aperto?',
  'stato-dubbio': 'Quale informazione mi aiuterebbe a fare un passo, senza dover risolvere tutto oggi?',
  'stato-gelosia': 'Quale desiderio mio diventa più visibile quando mi confronto con qualcun altro?',
  'stato-gratitudine': 'Quale gesto concreto mi ha fatto sentire sostenuta oggi?',
  'stato-impazienza': 'Che cosa vorrei anticipare? Cosa cambia se lascio ancora un po’ di tempo?',
  'stato-nervosismo': 'In quale momento è cambiato il mio ritmo? Che cosa stavo facendo subito prima?',
  'stato-orgoglio': 'Quale parte del lavoro o dell’impegno voglio riconoscermi?',
  'stato-paura': 'Che cosa mi farebbe sentire più al sicuro adesso? C’è qualcuno a cui posso chiedere compagnia?',
  'stato-rabbia': 'Quale limite vorrei nominare con calma, in una frase sola?',
  'stato-serenita': 'Che cosa c’è intorno a me quando mi sento così? Quale dettaglio vorrei ritrovare domani?'
};

const OSSERVAZIONI_ZONE: Record<string, string> = {
  'zona-anche': 'Seduta, nota se il peso è distribuito allo stesso modo sui due lati. Cambia appoggio solo se è più comodo.',
  'zona-ginocchia-gambe': 'Appoggia i piedi. Nota il peso e la temperatura delle gambe prima di cambiare posizione.',
  'zona-gola': 'Nota se la sensazione cambia mentre parli o mentre riposi la voce.',
  'zona-pancia': 'Nota quando la sensazione è comparsa e se varia sedendoti, camminando o dopo un pasto.',
  'zona-petto': 'Con le mani appoggiate sulle cosce, osserva qualche respiro al suo ritmo. Nota se la sensazione cambia.',
  'zona-schiena': 'Prova a sostenere la schiena con uno schienale e nota che cosa cambia nell’appoggio.',
  'zona-spalle-collo': 'Appoggia gli avambracci e lascia scendere le spalle. Nota la differenza senza tirare il collo.',
  'zona-testa': 'Distogli lo sguardo dallo schermo per un momento. Nota come tieni la mandibola e lascia che si distenda se ti viene naturale.'
};

const TONO_AYURVEDICO: Record<Dosha, string> = {
  vata: 'Oggi lavora sul ritmo. Scegli un orario realistico per il prossimo pasto e concediti un passaggio lento tra un impegno e l’altro.',
  pitta: 'Oggi prova a ridurre l’intensità dove puoi. Lascia una pausa fra due attività e cerca un posto fresco o tranquillo se ne senti il bisogno.',
  kapha: 'Oggi prova a introdurre un po’ di movimento. Parti da una passeggiata breve o da un compito piccolo che puoi iniziare senza fretta.'
};

interface Gesto {
  momento: MomentoAyurveda;
  titolo: string;
  testo: string;
  fonte: string;
}

export const MOMENTI_AYURVEDA = ['Mattina', 'Durante il giorno', 'Sera'] as const;
export type MomentoAyurveda = (typeof MOMENTI_AYURVEDA)[number];

export function momentoAyurveda(adesso: Date): MomentoAyurveda {
  const ora = adesso.getHours();
  if (ora < 12) return 'Mattina';
  return ora < 18 ? 'Durante il giorno' : 'Sera';
}

const ROUTINE_MATTINO: Gesto = {
  momento: 'Mattina', titolo: 'Pulisci la lingua dopo i denti',
  testo: 'Passa delicatamente il puliscilingua dal fondo verso la punta, fin dove ti è comodo. Poi risciacqua lo strumento.',
  fonte: 'Medicina ayurvedica · Lezione 17, p. 12 · CCRAS, Dinacaryā'
};

const MASSAGGIO: Gesto = {
  momento: 'Sera', titolo: 'Automassaggio tiepido alle mani',
  testo: 'Scalda fra i palmi qualche goccia di un olio che usi già sulla pelle. Massaggia piano palmi e dita per qualche minuto, poi togli l’eccesso.',
  fonte: 'Medicina ayurvedica · Lezione 18, pp. 7–8 · CCRAS, Nidrā. Adattamento alle mani.'
};

const SERA_CALMA: Gesto = {
  momento: 'Sera', titolo: 'Un passaggio lento verso il sonno',
  testo: 'Metti via lo schermo, abbassa le luci e scegli qualcosa di tranquillo, come leggere qualche pagina.',
  fonte: 'Medicina ayurvedica · Lezione 18, pp. 2–3'
};

function gestoDuranteIlGiorno(stati: readonly string[], dosha?: Dosha): Gesto {
  if (stati.some(id => ['stato-attaccamento', 'stato-gelosia', 'stato-dubbio', 'stato-confusione'].includes(id))) {
    return { momento: 'Durante il giorno', titolo: 'Dai un nome al pensiero',
      testo: 'Quando il pensiero torna, prova a dire «Sto notando una preoccupazione». Poi scegli un gesto che puoi fare adesso.',
      fonte: 'Medicina ayurvedica · Lezione 17, p. 17 · OMS, osservazione dei pensieri' };
  }
  if (stati.some(id => ['stato-ansia', 'stato-paura', 'stato-rabbia', 'stato-nervosismo', 'stato-impazienza'].includes(id))) {
    return { momento: 'Durante il giorno', titolo: 'Un minuto per ritrovare l’appoggio',
      testo: 'Appoggia i piedi a terra e guarda intorno a te. Nota tre cose che vedi e un suono. Lascia il respiro al suo ritmo.',
      fonte: 'Anatomia sottile · Lezione 9, p. 5 · OMS, radicamento' };
  }
  if (dosha === 'kapha') return { momento: 'Durante il giorno', titolo: 'Una passeggiata breve',
    testo: 'Se ti va di muoverti, esci per qualche minuto o fai un giro tranquillo in casa.',
    fonte: 'Medicina ayurvedica · Lezione 15, p. 6 · CCRAS, Vyāyāma' };
  if (stati.some(id => ['stato-serenita', 'stato-gratitudine', 'stato-orgoglio'].includes(id))) {
    return { momento: 'Durante il giorno', titolo: 'Riconosci un momento che vuoi ricordare',
      testo: 'Scrivi una riga su un momento in cui ti sei sentita presente. Annota che cosa stavi facendo.',
      fonte: 'Bioenergetica · Lezione 6, p. 5. Spunto di diario adattato.' };
  }
  return { momento: 'Durante il giorno', titolo: 'Una pausa tra due impegni',
    testo: 'Prima di passare al prossimo impegno, siediti un momento. Nota dove il corpo è sostenuto e lascia scorrere qualche respiro.',
    fonte: 'Anatomia sottile · Lezione 9, p. 5 · OMS, radicamento' };
}

function gestoDelMattino(stati: readonly string[]): Gesto {
  if (stati.some(id => ['stato-ansia', 'stato-paura', 'stato-nervosismo', 'stato-impazienza'].includes(id))) {
    return { momento: 'Mattina', titolo: 'Alzati al tuo ritmo',
      testo: 'Prima di alzarti, siediti sul bordo del letto con i piedi appoggiati. Muovi piano le caviglie e concediti il tempo di iniziare.',
      fonte: 'Medicina ayurvedica · Lezione 17, p. 9' };
  }
  return ROUTINE_MATTINO;
}

export function guidaAyurveda(adesso: Date, scelte: ScelteSintonia | null, squilibri: readonly Dosha[], costituzione?: CostituzioneAyurveda) {
  const oggi = chiaveGiorno(adesso);
  const domani = chiaveGiorno(new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate() + 1));
  const stagione = rtuRosenbergTra(oggi, domani)[0];
  const letturaStagione = stagione ? significatoVerificato('rtu-rosenberg', stagione.id) : undefined;
  const dosha = squilibri[0] ?? costituzione?.prevalente;
  const stati = scelte?.stati ?? [];
  const ids = stati.map(s => s.id);
  const zone = scelte?.zone ?? [];
  const freddo = stagione?.id === 'hemanta' || stagione?.id === 'sisira';
  return {
    stagione, letturaStagione, dosha,
    ayurveda: dosha ? TONO_AYURVEDICO[dosha] : 'La dinacaryā è il ritmo dei gesti quotidiani. Oggi scegli un momento al mattino e uno alla sera che puoi ripetere con calma.',
    domande: stati.flatMap(({ id, nome }) => DOMANDE_EMOZIONI[id] ? [{ id, nome, testo: DOMANDE_EMOZIONI[id] }] : []),
    osservazioni: zone.flatMap(({ id, nome }) => OSSERVAZIONI_ZONE[id] ? [{ id, nome, testo: OSSERVAZIONI_ZONE[id] }] : []),
    gesti: [gestoDelMattino(ids), gestoDuranteIlGiorno(ids, dosha), freddo || dosha === 'vata' ? MASSAGGIO : SERA_CALMA]
  };
}

export const FONTI_STUDIES = [
  { nome: 'CCRAS · Routine ayurvedica quotidiana', url: 'https://ccras.nic.in/wp-content/uploads/2024/07/Ayurvedic-Advocacy-for-Health-Promotion.pdf' },
  { nome: 'CCRAS · Stile di vita ayurvedico e benessere mentale', url: 'https://ccras.nic.in/ayurveda-based-dietary-and-lifestyle-advocacy-for-mental-health-psychiatric-disorders/' },
  { nome: 'OMS · Radicamento e osservazione dei pensieri', url: 'https://www.who.int/publications/b/53604' }
] as const;
