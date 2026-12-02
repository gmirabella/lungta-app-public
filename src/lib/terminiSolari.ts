import { attraversamentiSolari } from './longitudineSolare';

// I 24 termini solari (二十四節氣), uno ogni 15° di longitudine solare apparente a partire dall'equinozio di primavera.
// Caratteri e nomi inglesi: Hong Kong Observatory, «The 24 Solar Terms» (Tabella 1). Il pinyin è la trascrizione
// Hanyu Pinyin dei caratteri; l'italiano traduce il nome inglese dell'HKO.
export interface TermineSolare {
  hanzi: string;
  pinyin: string;
  italiano: string;
  inglese: string;
  // Termine maggiore o minore secondo l'HKO.
  maggiore: boolean;
}

const t = (hanzi: string, pinyin: string, italiano: string, inglese: string, maggiore: boolean): TermineSolare => ({ hanzi, pinyin, italiano, inglese, maggiore });

export const TERMINI_SOLARI: readonly TermineSolare[] = [
  t('春分', 'Chūnfēn', 'Equinozio di primavera', 'Vernal Equinox', true),
  t('清明', 'Qīngmíng', 'Luminoso e limpido', 'Bright and Clear', false),
  t('穀雨', 'Gǔyǔ', 'Pioggia dei cereali', 'Corn Rain', true),
  t('立夏', 'Lìxià', 'Inizio dell’estate', 'Summer Commences', false),
  t('小滿', 'Xiǎomǎn', 'I cereali si formano', 'Corn Forms', true),
  t('芒種', 'Mángzhòng', 'Cereali in spiga', 'Corn on Ear', false),
  t('夏至', 'Xiàzhì', 'Solstizio d’estate', 'Summer Solstice', true),
  t('小暑', 'Xiǎoshǔ', 'Caldo moderato', 'Moderate Heat', false),
  t('大暑', 'Dàshǔ', 'Grande caldo', 'Great Heat', true),
  t('立秋', 'Lìqiū', 'Inizio dell’autunno', 'Autumn Commences', false),
  t('處暑', 'Chǔshǔ', 'Fine del caldo', 'End of Heat', true),
  t('白露', 'Báilù', 'Rugiada bianca', 'White Dew', false),
  t('秋分', 'Qiūfēn', 'Equinozio d’autunno', 'Autumnal Equinox', true),
  t('寒露', 'Hánlù', 'Rugiada fredda', 'Cold Dew', false),
  t('霜降', 'Shuāngjiàng', 'Brina', 'Frost', true),
  t('立冬', 'Lìdōng', 'Inizio dell’inverno', 'Winter Commences', false),
  t('小雪', 'Xiǎoxuě', 'Neve leggera', 'Light Snow', true),
  t('大雪', 'Dàxuě', 'Neve abbondante', 'Heavy Snow', false),
  t('冬至', 'Dōngzhì', 'Solstizio d’inverno', 'Winter Solstice', true),
  t('小寒', 'Xiǎohán', 'Freddo moderato', 'Moderate Cold', false),
  t('大寒', 'Dàhán', 'Grande freddo', 'Severe Cold', true),
  t('立春', 'Lìchūn', 'Inizio della primavera', 'Spring Commences', false),
  t('雨水', 'Yǔshuǐ', 'Piogge di primavera', 'Spring Showers', true),
  t('驚蟄', 'Jīngzhé', 'Risveglio degli insetti', 'Insects Waken', false)
];

export const FONTE_TERMINI_SOLARI = { testo: 'Hong Kong Observatory, «The 24 Solar Terms»', url: 'https://www.hko.gov.hk/en/gts/time/24solarterms.htm' };

export interface PassaggioTermine { termine: TermineSolare; longitudine: number; istante: Date }

export function terminiSolari(da: Date, a: Date): PassaggioTermine[] {
  return attraversamentiSolari(15, da, a).map(({ longitudine, istante }) => ({ termine: TERMINI_SOLARI[longitudine / 15], longitudine, istante }));
}
