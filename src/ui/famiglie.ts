import { Famiglia } from '@/lib/preset';

export const NOMI_FAMIGLIA: Record<Famiglia, string> = {
  autoguarigione: 'Autoguarigione',
  tara: 'Tara',
  lalita: 'Lalitā',
  sarasvati: 'Sarasvatī',
  shiva: 'Śiva',
  altro: 'Altro',
  respiro: 'Respiro',
  yoga: 'Yoga',
  corpo: 'Corpo',
  ayurveda: 'Ayurveda',
  timer: 'Timer'
};

export const ORDINE_FAMIGLIE = Object.keys(NOMI_FAMIGLIA) as Famiglia[];
