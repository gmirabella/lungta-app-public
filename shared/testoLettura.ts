// Il testo principale è una lettura per la persona; le misure restano nei dettagli delle fonti.
// Gli ordinali del calendario tibetano (23° giorno, 9° mese) sono invece leggibili.
export function testoLetturaNarrativo(testo: unknown): testo is string {
  return typeof testo === 'string' && testo.trim().length > 0
    && !/\b(?:elongazione|longitudine|latitudine|geocentric[aoie]|eclittica)\b/i.test(testo)
    && !/\b\d+(?:[.,]\d+)?\s*°(?!\s*(?:giorn[oi]|mes[ei])\b)/i.test(testo);
}

export function sintesiLetturaValida(sintesi: unknown): sintesi is string {
  return testoLetturaNarrativo(sintesi) && sintesi.length <= 600;
}
