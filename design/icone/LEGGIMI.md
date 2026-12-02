# Lung-ta — icone illustrate

Serie aggiornata il 29 ottobre 2026 dopo il confronto con l'utente: figure riconoscibili, meno definizione, campiture morbide e grana dentro il colore. Riferimenti di stile dichiarati: The Midnight Gospel e Headspace, con una resa adulta e calma.

## Scelte confermate in conversazione

La prima proposta di pittogrammi è stata scartata. Il PDF fornito dall'utente (`Lung-ta · prototipi icone.pdf`) e le figure in `design/prototipi/v2/` sono il riferimento figurativo. L'utente ha approvato i campioni di cavallo e Tara con più grana e meno dettaglio, e ha chiesto di proseguire nello stesso stile.

Questo sostituisce le due idee astratte di Tara e Sarasvatī nella sezione 2 del catalogo: ora sono figure, con i soli attributi già visibili nel riferimento fornito. Non si tratta di nuove attestazioni iconografiche nella KB. Shiva resta il segno del canto, Lalitā arco e freccia, Altro la nicchia vuota: non sono state inventate altre figure o attributi.

I cinque dischi NgalSo mantengono l'ordine delle schede `knowledge/ngalso/chakra/` del branch `feat/kb-complete`: bianco/spazio, rosso/acqua, blu/terra, giallo/fuoco, verde/aria. Le schede non prescrivono HEX; questi valori sono scelte grafiche rimappabili.

## File

- `<id>.svg`: dodici file vettoriali, `viewBox="0 0 48 48"`, fondo trasparente; nessuna immagine incorporata, filtro, gradiente o texture nei tracciati.
- `anteprima.html`: tutte le icone su alba e notte a 192 e 48 px, con una prova supplementare dell'app a 32 px. Apribile senza server. Le copie inline sono rigenerate dai singoli SVG.
- `anteprime/<id>-alba.png` e `-notte.png`: 24 rese a 1024 px con grana, per presentazione.
- `anteprime/tavola.png`: confronto della serie a 192 e 48 px.
- `grana.png`: texture procedurale separata. L'HTML la ritaglia sulla silhouette, la attenua a 48 px e la elimina a 32 px.
- `campioni/`: prove raster di stile, generate con il tool integrato imagegen. Non sono SVG e non sono usate come immagini incorporate nei vettori.
- `palette.json`: valori semantici usati dall'anteprima; nessun cambiamento a `src/ui/tema.ts`.

## Ruoli colore

Ogni campitura usa `fill="var(--ruolo, #fallbackAlba)"`. Si può rimappare ogni ruolo dal tema, senza modificare la geometria.

| Ruolo | Corrispondenza / scelta |
|---|---|
| `--luce` | `Tema.lunaLuce` |
| `--corallo` | `Tema.colli[1]` |
| `--ocra`, `--ocra-ombra`, `--ocra-profonda` | `Tema.stupa[0..2]` |
| `--salvia` | `Tema.colli[0]` nei simboli; verde approvato fisso nelle figure e nei gioielli |
| `--blu-profondo` | `Tema.colli[2]` in alba; in notte schiarito verso `lunaLuce` per separare capelli e fondo |
| `--salvia-ombra` | Tinta derivata dedicata, rimappabile |
| `--blu-tessuto`, `--blu-fiore` | Blu della direzione figurativa approvata, ruoli aggiuntivi rimappabili |
| `--dettaglio` | Inchiostro scuro per l'occhio del cavallo, anche in notte perché poggia sul corpo chiaro |
| `--chakra-spazio/acqua/terra/fuoco/aria` | Colori NgalSo, invarianti nei due temi |

Le figure approvate richiedono più ruoli cromatici del limite iniziale di tre più luce: mantengono pelle, vesti, capelli, loto e gioielli riconoscibili. I ruoli aggiuntivi sono espliciti e non fingono di essere già presenti nell'interfaccia `Tema`.

In HTML, inserire l'SVG inline perché erediti le variabili. Un `<img src="…svg">` usa i fallback. In React Native occorre convertire le variabili in props `fill` di `react-native-svg`; questa cartella non integra ancora le icone nell'app.

## Riproduzione

`strumenti/vettorializza.py` ricava campiture pulite dalle tre figure raster approvate usando quantizzazione e VTracer, elimina la grana prima di tracciarla e aggiunge pochi dettagli leggibili del viso. Dipendenze: Pillow, numpy, scipy, vtracer. `strumenti/simboli.py` costruisce i nove soggetti geometrici con forme morbide e conteggi deterministici. `strumenti/anteprima.cjs` (Node + sharp) rigenera anteprima, texture e PNG dagli SVG.

La conversione vettoriale semplifica deliberatamente le variazioni del pigmento; l'applicazione della grana resta separata. L'anteprima HTML e i PNG sono due rese della stessa geometria, con texture calibrata per il rispettivo formato.
