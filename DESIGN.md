---
name: Lung-ta
description: Flusso organico per Oggi, sintonia e Pratica; calendario in Percorso e migrazione visiva circoscritta.
colors:
  fondo-blu: "#1b36a6"
  inchiostro: "#fbf4e6"
  attenuato: "#d0daf4"
  salvia: "#7fa595"
  salvia-ombra: "#527c82"
  corallo: "#d9785f"
  corallo-ombra: "#c4664f"
  blu-alto: "#294cae"
  blu-medio: "#2546ab"
  blu-profondo: "#273a8f"
  blu-petrolio: "#3e5e6e"
  ocra: "#e8b65a"
typography:
  title:
    fontFamily: NunitoSans_700Bold
    fontSize: 36
    lineHeight: 40
  body:
    fontFamily: NunitoSans_400Regular
    fontSize: 15
  advice:
    fontFamily: NunitoSans_500Medium
    fontSize: 16
    lineHeight: 24
    letterSpacing: -0.2
  reading:
    fontFamily: NunitoSans_400Regular
    fontSize: 16
    lineHeight: 25
  section:
    fontFamily: NunitoSans_700Bold
    fontSize: 24
    lineHeight: 32
    letterSpacing: -0.4
  setter-title:
    fontFamily: NunitoSans_700Bold
    fontSize: 28
    lineHeight: 34
    letterSpacing: -0.6
  sensation:
    fontFamily: NunitoSans_500Medium
    fontSize: 22
    lineHeight: 30
    letterSpacing: -0.3
  timer:
    fontFamily: NunitoSans_500Medium
    fontSize: 76
    lineHeight: 84
  label:
    fontFamily: NunitoSans_400Regular
    fontSize: 13
spacing:
  screen: 26
components:
  azione:
    backgroundColor: "{colors.inchiostro}"
    textColor: "{colors.fondo-blu}"
    height: 52
    padding: "13px 18px"
---
# Design System: Lung-ta

## Overview

**Creative North Star: "Flusso"**

Oggi e Pratica adottano la variante Flusso (indice 0) del riferimento approvato congelato in `design/prototipi/organica-approvata/riferimento.html`. Forme ampie ai margini, pigmento opaco e grana lasciano testo e azioni liberi sul fondo. Il riferimento vincola tracciati, colori, grana e pesi tipografici; non è un invito a reinterpretarli.

L'ambito implementato comprende `src/ui/organica/`, Oggi con lettura pubblica, `FrequencySetter`, `OndeSintonia` e consiglio nei tre ambiti, la scelta durata e il timer di Pratica, più la navigazione condivisa. Il calendario in Percorso usa Nunito Sans e i colori organici; la schermata che lo contiene resta mista. Archivio, altre parti di Percorso, Impostazioni e alcuni controlli riutilizzati mantengono `src/ui/tema.ts`, `Testi` e Lora: la migrazione dell'app non è completa.

Questa descrizione aggiorna la composizione in base ai sorgenti attuali, conservando l'identità già approvata. Il riferimento Flusso documenta il mondo visivo; non è uno screenshot della Home integrata. Non sono disponibili una prova su telefono fisico né screenshot nativi dell'insieme: safe area, font grandi, gesti annidati e continuità del fondale restano da verificare su dispositivo. Nessuna corrispondenza pixel-perfect è attestata.

**Key Characteristics:**
- Un solo fondale sotto contenuto e tab bar.
- Forme e grana del riferimento approvato.
- Nunito Sans e contenuto senza card nelle nuove composizioni.
- Onde di particelle espressive e selezioni testuali, senza indicatori numerici di frequenza.

## Colors

Il blu è la superficie continua; inchiostro e attenuato distinguono lettura primaria e secondaria. Salvia e corallo, con le rispettive ombre, appartengono ai tracciati; blu stratificati, petrolio e ocra conservano le campiture originali. Fonti: `src/ui/organica/tokens.ts` e `fondali.json`.

**The Reference Rule.** Conservare ogni coppia tracciato/colore SVG del Flusso approvato; non ridisegnare sagome simili né sostituire la palette con il tema precedente.

## Typography

Le nuove composizioni usano Nunito Sans, caricata nei pesi 400/500/600/700 in `app/_layout.tsx`. Lora resta nei componenti e negli schermi precedenti, non nei nuovi titoli, nel calendario unificato o nel timer. Le misure sono unità di layout React Native; le coppie indicano dimensione/interlinea.

| Ruolo implementato | Peso e misure | Uso |
| --- | --- | --- |
| Giorno lunare | 700, 36/40, spaziatura −1.2 | Titolo centrato sotto la luna |
| Marchio / pagina | 700, 20/30, −0.6 / 400, 13/20 | Header con accesso Impostazioni a destra |
| Sezione | 700, 24/32, −0.4 | Oggi e Consiglio per te; Calendario usa 24/32 senza spaziatura esplicita |
| Lettura pubblica | 400, 16/25 | Paragrafo Oggi |
| Come mi sento | 700, 28/34, −0.6 | Titolo del Frequency Setter |
| Sensazioni / zone | 500, 22/30, −0.3 / 500, 16/24, −0.3 | Selezionate: 700 e inchiostro |
| Aiuto / note | 400, 14/21 / 400, 13/20 | Istruzione del gesto, stato e fonti |
| Ambiti del consiglio | 400, 14/20; attivo 700 | Corpo, Mente, Pratica spirituale |
| Consiglio | 500, 16/24, −0.2 | Nomi delle pratiche collegati in 700 |
| Calendario | 400, 15/24; filtri 600, 14/22 | Eventi e dettagli; sottotitoli 600, 16/24 |
| Durata / tempo restante | 500, 108/108 / 500, 76/84 | Cifre tabulari; titolo del timer 600, 22 |
| Navigazione principale | 400, 12; attiva 700 | Quattro destinazioni dell'app |

## Layout

`MondoApp` possiede il fondale condiviso; scene e tab bar sono trasparenti. `SchermoOrganico` rispetta gli inset di sistema, usa margini laterali (26) e contenuto scorrevole. Il disegno sborda (26) su ogni lato per la parallasse. I tracciati restano immutati mentre la viewport si adatta.

Oggi segue questo ordine: header con marchio, nome pagina e Impostazioni; luna con fase astronomica reale (`Scena`, lato 142) e giorno lunare; lettura pubblica **Oggi** con eventuali fonti; **Come mi sento** con onde, sensazioni e zone; **Consiglio per te** con i tre ambiti. Seguono le schede quando previste, la ripresa rapida, data, saluto, eventuale qualità del ciclo e allenamenti. Il calendario è in Percorso, dopo il riepilogo del mese.

Il blocco lunare ha altezza minima 302, luna a 24 dall'inizio e giorno con spazio superiore 184. La lettura ha padding superiore/inferiore 12/10. Il setter usa 30/12; le onde occupano 280 in altezza e sbordano di 26 per lato. Il consiglio usa 28/30. Sono spazi locali osservati nei componenti, non una nuova scala generale.

Pratica conserva titolo, durata, proposte, Inizio, preset e relativi strumenti. I contenuti aggiuntivi non vengono eliminati per imitare la sola porzione visibile del prototipo. Percorso usa ancora `Schermo` con margini laterali 24; non eredita automaticamente la composizione di `SchermoOrganico`.

## Elevation & Depth

Nessuna ombra di card o pannelli nelle nuove composizioni. La profondità viene dai tre livelli SVG e dalla grana ripetuta. La parallasse segue lo scroll con ampiezza base (12), pesata per livello e disabilitata con movimento ridotto. Grana del fondale a opacità (0.8), grana lunare a (0.75). La tab bar non ha bordo superiore né elevazione.

## Shapes

I fondali sono copie dei tracciati approvati, non forme generate. L'azione chiara ha quattro raggi distinti (25, 30, 24, 29), riusati dalla conferma della sintonia. I passi durata occupano (44 × 44); le proposte hanno larghezza (52) e altezza minima (44), con selezione chiara. Sensazioni e ambiti sono testi con un segno inferiore di 2 alla selezione, senza pillole o pannelli. Niente card aggiuntive per consiglio, luna o preset. Le onde sono un campo distinto di particelle e non sostituiscono le sagome del fondale.

## Components

- `Fondale` seleziona Oggi, Pratica o quiete; `MondoApp` lo estende sotto la navigazione.
- `Azione` usa testo bold, altezza minima (52) e opacità alla pressione (0.7).
- Header (`SchermoOrganico`): marchio a sinistra, nome pagina e azione a destra con distanza 12; `AccessoImpostazioni` ha area 44 × 44 e icona SVG a cursori di 22. Resta separato dalla navigazione principale.
- Lettura **Oggi**: testo pubblico e fonti eventuali sotto il paragrafo, deduplicate per URL; ogni link ha altezza minima 44. I collegamenti compatti **Fonte 1**, **Fonte 2**, ecc. aprono le fonti esterne; la numerazione è unica per URL e l’etichetta accessibile include il dominio. La lettura e il consiglio personale sono blocchi distinti.
- `FrequencySetter`: lo scroll orizzontale esplora un'anteprima; il tocco aggiunge/toglie una scelta. Sensazioni distanziate di 27, area minima 48 × 52. Le zone compaiono solo quando disponibili, in una seconda riga più quieta a distanza 22. Il riepilogo permette di rimuovere ogni scelta con controlli alti almeno 48. Selezioni multiple e facoltative; la conferma resta possibile anche senza scelte. **Conferma la sintonia** usa l'azione chiara (altezza minima 52, distanza superiore 25); durante l'attesa è disabilitata con opacità 0.5. Il testo di stato sotto il controllo distingue attesa, modifiche e conferma.
- `OndeSintonia`: un solo tubo particellare crema/salvia, con nucleo denso, volume suggerito dalla luce e particelle sparse oltre bordi poco delineati. Le sensazioni fondono frequenza visiva (2.2–3.6 cicli), ampiezza e trama; serenità e gratitudine hanno maggiore ampiezza e frequenza secondo la convenzione visiva richiesta; le zone modificano soltanto piccoli tratti della stessa curva. Canvas locale trasparente in WebView, 11.000 punti, con più dispersione e 18% di particelle esterne, in una chiamata WebGL e limite di 30 fps; il bridge riceve solo cambi di assetto/attivazione, mai frame. Assestamento esponenziale (coefficiente 7/s), fase che avanza a 0.85 rad/s, particelle che scorrono lungo il campo e respiro lieve. Si ferma con movimento ridotto, background, schermata senza fuoco o campo fuori viewport. Senza WebGL, Canvas 2D anima circa 2.750 punti a un massimo di circa 17 fps: il ripiego resta in movimento e risponde alle scelte. Il campo è decorativo, non intercetta tocchi e non comunica misure, diagnosi, audio o Hz. Il prototipo originale rimane congelato; la frequenza maggiore e i contorni diffusi sono la correzione richiesta per la versione integrata.
- **Consiglio per te**: tab locali Corpo / Mente / Pratica spirituale, a larghezza flessibile, distanza 12 e altezza minima 52; il segno inferiore, il peso bold e inchiostro identificano l'ambito attivo. Cambiare ambito mostra una proposta già ottenuta, senza confermare nuovamente la sintonia. Una bozza modificata conserva il consiglio precedente con indicazione esplicita. `TestoEspandibile` mostra **il resto…** quando il testo misurato supera quattro righe; l'espansione avviene sul posto. I collegamenti aprono la pratica nell'Archivio.
- Navigazione principale testuale: Oggi / Pratica / Archivio / Percorso. Punto sopra la voce attiva (5), peso bold e colore inchiostro; le altre voci usano regolare e attenuato. Nessuna icona aggiunta. La barra usa altezza 96 più inset inferiore, padding superiore 30 e inferiore 22 più inset; le voci hanno altezza minima 44.
- `CalendarioUnificato` in Percorso: titolo, nota sul luogo/fuso e filtri orizzontali persistenti (distanza 12, altezza minima 48). L'elenco ha righe alte almeno 56; il tocco apre il dettaglio sul posto con convenzione e fonti del calcolo/data ed eventuale significato. Il dettaglio usa filetti sottili, padding verticale 16 e distanza 10. Stati di caricamento, errore, filtri spenti e copertura incompleta sono espliciti; non implicano disponibilità di tradizioni non ancora verificate.
- Il timer mostra il **tempo restante**, Pausa/Ripresa e Fine. Durante timer e riepilogo il fondale è in quiete, senza forme organiche, e la tab bar è nascosta.
- Preset, creazione/modifica/eliminazione, pausa, ripresa, salvataggio sessioni e annotazioni restano operativi. I controlli precedenti riutilizzati non costituiscono una nuova libreria organica completa.

## Do's and Don'ts

- Conservare tracciati, palette, grana e pesi del riferimento Flusso.
- Usare un unico fondale per nuove schermate e tab bar, rispettando safe area e scroll.
- Mantenere fase lunare reale e tutte le funzioni dei preset e delle sessioni.
- Conservare l'ordine Oggi → sintonia → consiglio; distinguere anteprima, selezione e conferma.
- Documentare nel calendario solo eventi e coperture realmente disponibili, con convenzioni e fonti visibili.
- Non introdurre card, nuove forme o navigazione nel timer.
- Non trasformare le onde in misure o in una nuova identità del fondale.
- Non dichiarare completata la migrazione degli altri schermi, le slice del calendario o la verifica pixel-perfect senza evidenze native e prova su dispositivo.
