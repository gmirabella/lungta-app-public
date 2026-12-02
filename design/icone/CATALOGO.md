# Lung-ta: catalogo delle icone, da confermare

Fonti pubbliche: `DESIGN.md`, `design/prototipi/` (v1 e v2) e knowledge base inclusa in `knowledge/`.
Per divinità, mantra e chakra uso solo gli attributi scritti nelle schede. Dove la scheda non li riporta scrivo `CONTENUTO_DA_FORNIRE` e propongo un segno astratto neutro.

---

## 1. Stile

1. **Mood.** Fresco, 2026. Vicino a *The Midnight Gospel*: campiture piatte, colori saturi ma adulti, forme surreali e geometriche (lune enormi, colli a fasce, architetture ridotte a solidi semplici). È più serio e meno infantile di Headspace. Niente viola new age, galassie o scintille.
2. **Forme.** Pochi solidi semplici sovrapposti per piani (cerchio, cupola, gradoni, fasce ondulate), senza contorni. Al massimo tre piani per forma, come lo stupa a tre toni di ocra della schermata Oggi.
3. **Palette, presa da `src/ui/tema.ts`.**
   - Tema `alba`, su fondo `#ECE5DA`: cielo `#F4C9A8 → #F1DCCB`, colli salvia `#7FA595` / corallo `#D9785F` / blu `#3E5E6E`, stupa ocra `#E8B65A / #C69043 / #9C6D34`, luna `#FBF4E6`, inchiostro `#24211F`, accento `#C4664F`.
   - Tema `notte`, su fondo `#14171B`: cielo `#0C1A22 → #17283A`, colli ottanio `#2F6F6A` / corallo `#C4664F` / blu notte `#1F3346`, stupa `#E0A64B / #B9843A / #8E6430`, luna `#F3E7CF`, inchiostro `#F1E8D8`, accento `#D9785F`.
4. **Uso del colore.** Ogni icona è una piccola scena o un solido: un colore pieno dominante (corallo, ottanio, blu o ocra), un secondo colore di contrasto e la luna o il crema come punto di luce. I colori di tradizione della KB (chakra, Tara degli elementi) prevalgono sulla palette quando sono scritti nella scheda.
5. **Grana.** Evidente, come nell'anteprima di Oggi: rumore fine e uniforme sopra le campiture. Nelle icone piccole (48 px) va resa più leggera o tolta, altrimenti sporca il segno.
6. **Leggibilità.** Il segno si riconosce a 48 px, e a 32 px per l'icona dell'app. Una sola idea per icona, senza testo tranne le sillabe seme dei chakra.
7. **Prototipi.** Le figure 3D di argilla e diorama in `design/prototipi/` sono superate. Il riferimento visivo ora è l'anteprima della schermata Oggi (`scratchpad/v2-notte.svg.png`, `v2-alba.svg.png`).

---

## 2. Elenco per famiglie

Regola dell'utente: **un'icona per famiglia, non per voce.** Si tocca la famiglia e dentro si sceglie da una lista testuale (per esempio Tara → Verde, Bianca, Chittamani, i mantra). Le varianti interne non hanno icona.

| # | id icona | famiglia | dentro (lista testuale) | idea dell'icona |
|---|---|---|---|---|
| 1 | app-lungta | Icona dell'app | — | Il cavallo con il gioiello a tre gemme, ridisegnato piatto e surreale nella nuova palette. |
| 2 | famiglia-autoguarigione | Autoguarigione NgalSo | Autoguarigione II: corto (video su R2) e lungo (link YouTube); poi Pratica quotidiana, I e III, per l'Ambiente | Colonna di cinque dischi nei colori di luce dei chakra secondo la KB (dall'alto bianco, rosso, blu, giallo, verde), sopra uno stupa a gradoni. |
| 3 | famiglia-tara | Tara | Tara Verde, Tara Bianca, Tara Chittamani, i 21 mantra di Tara (raggruppati per attività: pacificare, accrescere, magnetizzare; quello irato escluso dal consiglio) | Cerchio di 21 piccoli punti attorno a una luna piena: il numero, non un attributo iconografico (la KB non ne riporta). |
| 4 | famiglia-sarasvati | Sarasvatī | mantra di Sarasvatī: `CONTENUTO_DA_FORNIRE` (nella KB c'è solo la scheda della divinità, senza mantra né iconografia) | Segno astratto neutro: una fascia ondulata sotto una mezzaluna. Iconografia `CONTENUTO_DA_FORNIRE`. |
| 5 | famiglia-shiva | Shiva | Namaḥ Śivāya, Shiva Shambho | Tre archi concentrici, cioè il canto. Nessun attributo di Śiva, perché le schede non ne hanno. |
| 6 | famiglia-lalita | Lalitā Tripurasundarī | mantra: `CONTENUTO_DA_FORNIRE`, richiede trasmissione (scheda `mahavidya-tripura-sundari`) | Arco teso con freccia, geometrico. Viene dall'iconografia della scheda («nelle quattro mani: laccio, pungolo, frecce e arco»). |
| 7 | famiglia-altro | Altro | divinità senza contenuti definiti: Gelug (Amitayus, Buddha della Medicina, Chenrezig, Manjushri, Vajrasattva, Padmasattva, Shakyamuni, Tsongkhapa, Lama Gangchen, Ushnishavijaya, Dzambhala Giallo) e altre Mahāvidyā. Le irate restano fuori dal consiglio. Una divinità diventa famiglia propria quando ha mantra nella KB. | Nicchia ad arco vuota su basamento a gradoni. È un segno neutro, perché le schede non riportano iconografia. |
| 8 | famiglia-respiro | Respiro | Nāḍī śodhana, Bhrāmarī, Ujjāyī, Śītalī, Kapālabhāti, Respirazione del Vaso, Respirazione di purificazione | Due onde che si incrociano e si alternano. |
| 9 | famiglia-yoga | Yoga | corso del sabato, Yoga nidra, bandha | Tappetino isometrico sotto una piccola mezzaluna. |
| 10 | famiglia-corpo | Corpo e medicina cinese | Baduanjin, drenaggio linfatico | Otto tasselli in griglia, come un broccato. |
| 11 | famiglia-ayurveda | Rimedi ayurvedici | abhyanga, tisane (zenzero, cannella, liquirizia), latte d'oro, ashwagandha | Tazza isometrica con una radice. |
| 12 | famiglia-timer | Timer e sottofondi | timer libero, pioggia, altri sottofondi | Arco di cerchio aperto su un punto, con tre tratti di pioggia. |

**Senza icona:**
- **Muay Thai e Sparring.** Sono tracking (un tocco registra, un secondo tocco annulla), non pratiche da scegliere: bastano due bottoni testuali piccoli in Oggi.
- **Chakra.** Non si scelgono come pratica: compaiono dentro l'Autoguarigione. I loro colori e simboli dalla KB possono servire per un'illustrazione interna più avanti, non come icone.
- **Dosha, stati, zone.** Sono etichette e dati, non pratiche: restano testo.
- **Segni video, link, timer.** Il tipo di supporto si legge in testo nella lista (per esempio "lunga · video").

---

## 3. Riepilogo dei numeri

**12 icone in tutto**: 1 per l'app e 11 di famiglia (autoguarigione, tara, lalita, sarasvati, shiva, altro, respiro, yoga, corpo, ayurveda, timer). Prima erano circa 60.

---

## 4. Priorità

- **Subito (MVP):** app, Autoguarigione, Tara, Respiro, Timer e sottofondi. Coprono Oggi e Pratica.
- **Poi:** Shiva, Yoga, Corpo, Rimedi ayurvedici, Altro (il segno neutro si può fare subito).
- **Quando ci sono i mantra:** Lalitā e Sarasvatī. Le icone si possono già disegnare, ma le famiglie restano vuote finché i mantra non arrivano, con fonte e trasmissione.

---

## 5. Bozza del prompt per Codex (da usare dopo la conferma)

> Crea icone per l'app Android "Lung-ta", un supporto personale e sobrio alla pratica spirituale (Gelug NgalSo, yoga, ayurveda).
>
> **Stile:**
> - mood fresco 2026, vicino a *The Midnight Gospel*: campiture piatte, colori saturi ma adulti, forme surreali e geometriche costruite con pochi solidi (cerchi, cupole, gradoni, fasce ondulate);
> - nessun contorno, nessun gradiente tranne quello del cielo, nessun lucido o 3D;
> - più serio di Headspace, niente estetica infantile o new age (viola, galassie, scintille, aure);
> - nessun testo tranne le sillabe seme indicate.
>
> **Grana:** evidente, fine e uniforme sopra le campiture, come nell'anteprima allegata della schermata Oggi. Nella resa a 48 px deve restare leggera.
>
> **Palette.** Usa solo questi colori, al massimo tre più la luce per icona:
> - tema chiaro `alba`: corallo `#D9785F`, salvia `#7FA595`, blu `#3E5E6E`, ocra `#E8B65A` / `#C69043` / `#9C6D34`, luce `#FBF4E6`, inchiostro `#24211F`;
> - tema scuro `notte`: ottanio `#2F6F6A`, corallo `#C4664F`, blu notte `#1F3346`, ocra `#E0A64B` / `#B9843A` / `#8E6430`, luce `#F3E7CF`, inchiostro `#F1E8D8`.
>
> **Formato principale: SVG a tema.**
> - `design/icone/<id>.svg`, viewBox 0 0 48 48, forme semplici (path, circle, polygon), nessuna immagine incorporata.
> - Ogni colore è un ruolo, non un valore fisso: `fill="var(--dominante)"`, `var(--contrasto)`, `var(--luce)`, `var(--ombra)`. L'app li sostituisce con i colori del tema `alba` o `notte`.
> - La grana non va nell'SVG: la aggiunge l'app con una texture sovrapposta.
>
> **Formato secondario, solo per anteprima e presentazione:** `design/icone/anteprime/<id>-alba.png` e `<id>-notte.png`, 1024×1024, con grana evidente e fondo del tema.
>
> **Vincolo:** non aggiungere attributi iconografici (colori, oggetti, posture, mudrā) oltre a quelli scritti per ogni voce. Se un'idea richiede un dettaglio non indicato, usa un segno astratto.
>
> **Riferimento:** allega `v2-alba.svg.png` e `v2-notte.svg.png`.
>
> **Elenco:** [incollare qui le righe confermate del catalogo, con id e idea].

Nota tecnica: React Native non legge le variabili CSS negli SVG. Al momento dell'integrazione gli SVG vanno convertiti in componenti `react-native-svg` che ricevono i colori come props dal tema. Basta un passaggio automatico.

---

## 6. Scelte che restano all'utente

1. **Mantra di Lalitā e Sarasvatī.** Mancano nella KB (`CONTENUTO_DA_FORNIRE`). Vanno forniti con la fonte, e per Lalitā c'è anche la trasmissione.
2. **Colori degli elementi.** I chakra NgalSo nella KB (spazio bianco, acqua rosso, terra blu, fuoco giallo, aria verde) e le bandierine nel brief visivo originale (spazio blu, aria bianco, fuoco rosso, acqua verde, terra giallo) sono in conflitto. Per l'icona dell'Autoguarigione consiglio la KB.
3. **Icona dell'app:** ridisegnare il cavallo nel nuovo stile (consigliato) oppure tenere la resa 3D.
4. **Formato:** SVG a tema (consigliato), più PNG 1024 per le anteprime.
5. **Conferma finale** delle 12 idee di icona prima di lanciare Codex.
