// Tutti i parametri del movimento in un solo punto, da tarare sull'esempio dell'utente.
export const MOVIMENTO = {
  parallasse: {
    // 0 = scorre con il contenuto; 0,5 = metà velocità; 1 = resta ferma.
    luna: 0.55,
    particelle: 0.7,
    data: 0.25
  },
  luna: {
    lato: 300,
    scalaMassima: 1.18,
    // Pixel di rimbalzo verso il basso per arrivare alla scala massima.
    rimbalzoPerScalaMassima: 220,
    scalaAlTocco: 0.94
  },
  archivio: {
    // Lato dell'icona di famiglia in testata.
    icona: 168
  },
  particelle: {
    numero: 34,
    raggioInterno: 150,
    raggioEsterno: 250,
    dimensioneMinima: 1.5,
    dimensioneMassima: 4,
    opacitaMassima: 0.55,
    // Durata di un ciclo di deriva, in millisecondi.
    durataMinima: 9000,
    durataMassima: 18000,
    // Quanto sale una particella in un ciclo, in pixel.
    deriva: 46,
    // Spinta verso l'esterno quando si tocca la luna, in pixel.
    soffio: 26
  }
} as const;
