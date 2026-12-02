# Onda unica · prototipo del 2 novembre 2026

L'utente ha scartato l'orbita implementata e chiesto di tornare all'idea 1: un'onda aperta, particellare, magnetica e spirituale. La scelta sostituisce l'approvazione precedente dell'orbita. L’utente ha poi approvato la materia, chiedendo per l’app più curve, un tubo più materico e particelle sparse oltre bordi poco delineati. `index.html` rimane il prototipo originale: queste correzioni sono nel componente del progetto.

Anteprima locale: `http://127.0.0.1:8770/design/prototipi/sintonia-onda/` (server statico dalla radice del progetto, dipendenze installate per il font Nunito Sans).

- Una sola curva continua con 16.000 punti di pigmento, crema e salvia, sul blu esistente. Nessun contorno chiuso o onda separata.
- Le sensazioni cambiano ampiezza, spaziatura, densità e irregolarità della stessa forma. La selezione multipla fonde i parametri.
- Lo scorrimento dà un'anteprima senza selezionare; il tocco aggiunge o toglie.
- Le zone producono una perturbazione locale lieve, senza simulare una misura anatomica.
- Movimento lento e coerente. Sospensione fuori vista e in background, movimento ridotto e comando pausa.
- Solo prova grafica: nessun dato salvato, chiamata AI, suono o valore scientifico in Hz. I nomi delle sensazioni non esprimono giudizi o corrispondenze religiose.

La versione 2D canvas rende verificabile il movimento prima della trasposizione nativa. Non introduce dipendenze né modifica l'app.

## Integrazione nell’app

`src/ui/OndeSintonia.tsx` usa ora il renderer locale di `src/ui/sintonia/paginaOnda.ts`: un solo campo WebGL trasparente (11.000 particelle, più sparse), nucleo crema/salvia con luce e polvere ai bordi. Frequenza visiva 2.2–3.6 cicli, propagazione continua e scorrimento delle particelle. `assetto.ts` combina sensazioni e anteprima e mantiene le zone come perturbazioni lievi. Nessun significato religioso o diagnostico è dedotto dai parametri.

Il bridge invia parametri soltanto al cambio di stato, senza aggiornamenti React per frame. Movimento ridotto, background, perdita di fuoco e campo fuori vista fermano il moto. Senza WebGL il campo Canvas 2D anima circa 2.750 punti, mantenendo la propagazione e i cambi con le scelte. Nessuna nuova dipendenza.

`implementazione-app.png` è la cattura del renderer effettivo a 390 × 280 nel browser, non uno screenshot nativo dell’intera Home. La verifica sul telefono rimane necessaria. Il prototipo precedente e le sue immagini non vengono rigenerati.

Correzione successiva alla prova sul telefono: la fase ora avanza visibilmente e le particelle scorrono, anche in Canvas 2D. `onda-viva.png` documenta un fotogramma del nuovo renderer; la verifica confronta due istanti diversi, senza rigenerare il prototipo. Le fonti numerate appartengono alla Home nativa.
