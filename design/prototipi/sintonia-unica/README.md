# Sintonia — un unico segnale

Proposte raster generate con il tool imagegen integrato il 2 novembre 2026, usando il prototipo Flusso approvato come riferimento visivo. Ogni PNG misura 853 × 1844 px. I prompt iniziali e il passaggio di rifinitura sono salvati accanto alle immagini; le prime versioni sono conservate in `esplorazioni/`.

| Opzione | Immagine | Idea |
| --- | --- | --- |
| 1 · Segnale | [01-segnale.png](01-segnale.png) | Un'onda continua di pigmento: forma, ampiezza e regolarità cambiano insieme. |
| 2 · Membrana | [02-membrana.png](02-membrana.png) | Un'unica superficie materica si contrae e si distende, con profondità morbida. |
| 3 · Orbita | [03-orbita.png](03-orbita.png) | Un solo contorno chiuso e asimmetrico, con densità e spessore granulari. |

L'utente aveva scelto **3, l'orbita come nel prototipo**, ma ha poi scartato la resa implementata (contorno sformato) e chiesto di tornare alla **1, con una sola onda particellare magnetica**. La direzione corrente è in [sintonia-onda](../sintonia-onda/). La scelta delle zone del corpo deve produrre **una variazione visiva lieve**, mantenendo lo stesso campo. Il materiale sull'orbita qui sotto resta come documentazione del tentativo scartato.

Le tre proposte hanno Serenità e Ginocchio selezionati per confrontare le forme a parità di stato. I nomi e il testo dentro i mock servono al contesto: non autorizzano cambi alla luna, al copy, alle icone o alla navigazione dell'app. Il solo segnale centrale è oggetto della scelta.

## Trasposizione dell'orbita approvata

- Un unico anello di pigmento, non più tre nastri, né anelli concentrici.
- Le sensazioni modificano la struttura complessiva; più sensazioni confluiscono nello stesso contorno.
- Le zone aggiungono un piccolo cambiamento locale di densità/asimmetria. Non sono una mappa anatomica o una misura del corpo.
- Movimento lentissimo di respiro e deformazione, senza rotazione continua o effetto caricamento.
- Nessun valore in Hz, simbolo sacro, attributo tradizionale o suono inventato.
- Implementazione iniziale con SVG e Reanimated già disponibili: un assetto granulare precalcolato per selezione e animazione di pochi gruppi sul thread UI. Three.js non è necessario per questo risultato 2D.
- Movimento ridotto, app in background, tab non attiva e campo fuori vista sospendono il moto. I selettori restano usabili.

Le immagini sono riferimenti di composizione, non screenshot Android. La prova del risultato sul telefono rimane necessaria.
