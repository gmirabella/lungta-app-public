# Riferimento organico approvato

`riferimento.html` è il riferimento congelato: variante **Flusso**, indice **0**. Non modificare il file per farlo corrispondere all'implementazione.

SHA256: `a1ad03f894fd05badfa19c36e462000778abc38b252a3f1212b42de54abebea9`.

## Trasposizione nativa

- `src/ui/organica/fondali.json`: 6 livelli, 18 tracciati complessivi per Oggi e Pratica. Ogni coppia attributo `d`/`fill` è stata confrontata con il riferimento e risulta identica; cambiano solo involucro SVG e distribuzione per profondità.
- `tokens.ts`, `Mondo.tsx`, `SchermoOrganico.tsx`, `Azione.tsx`: palette, Nunito Sans 400/500/600/700, grana e fondale unico sotto contenuto e tab bar. Parallasse da scroll con rispetto del movimento ridotto.
- Oggi usa una luna di lato 142 e fase astronomica reale. Pratica conserva preset e funzioni sessione; il timer mostra il restante, senza forme organiche né tab bar. Archivio, Percorso, Impostazioni e controlli riutilizzati conservano parti del sistema precedente, inclusa Lora.

## Provenienza raster

`src/ui/organica/grana.png` (128 × 128 RGBA) e `grana-luna.png` (75 × 75 RGBA) derivano da `src/ui/grana-scura.png` (160 × 160 RGBA), ridimensionata con LANCZOS. Nessun imagegen e nessun nuovo disegno raster. Sono ripetute rispettivamente sul fondale (opacità 0.8) e sulla luna (0.75); le dimensioni adattano la scala della trama del riferimento.

## Verifica e limite QA

Hash del riferimento e identità delle 18 coppie `d`/`fill` SVG verificati. Export Android, TypeScript e test sono stati verificati nel lavoro di implementazione. `adb devices` è vuoto: mancano screenshot nativi Android e confronto visivo su dispositivo. Non dichiarare pixel-perfect Android; completare il confronto di Oggi, scelta durata, timer e continuità della tab bar quando è disponibile un dispositivo/emulatore.
