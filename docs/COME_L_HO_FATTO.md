<p align="center"><img src="../icone-app/icon.png" width="96" alt="The Lung-ta wind horse" /></p>
<h1 align="center">Lung-ta</h1>
<p align="center"><strong>Making a place for daily spiritual practice.</strong><br />An Android application for daily spiritual practice.</p>

Lung-ta brings a meditation timer, mantra, movement, a source-backed library and daily calendar rhythms into one Android application. The interface supports choosing a practice, practising and leaving the screen.

The project explores that idea through software, illustration and an extended collaboration with AI agents. Human direction, prototype review and device testing guided the iterations. The interface is in Italian. This is the story of how the design and implementation evolved.

<p align="center">
  <img src="../docs/showcase/app-oggi.png" width="30%" alt="Current Android app: Oggi, with the moon and the daily reading" />
  <img src="../docs/showcase/app-pratica.png" width="30%" alt="Current Android app: choosing fifteen minutes of practice" />
  <img src="../docs/showcase/app-percorso.png" width="30%" alt="Current Android app: the weekly practice view" />
</p>

*Author-supplied Android screenshots, December 2026: Oggi, Pratica and Percorso.*

> Independent public snapshot: one initial commit, no imported Git history, and no personal context or deployment credentials. See [snapshot boundaries](../PUBLIC_SNAPSHOT.md).

## Technical architecture

Lung-ta is a modular React Native application with a local SQLite data layer and a small Cloudflare Worker for optional model calls. The client owns the domain decisions: calendar calculations, practice eligibility, ranking, timer state and persistence. The Worker validates typed requests, forwards a restricted payload to OpenRouter and validates the model's structured output. It does not host the knowledge base.

```mermaid
flowchart TB
  subgraph BUILD["Build time · content compilation"]
    MD["knowledge/*.md<br/>YAML metadata + source references"]
    VALIDATOR["scripts/kb<br/>Zod schemas + semantic validation"]
    BUNDLE["src/kb/kb.json<br/>Versioned content bundled with the app"]
    MD --> VALIDATOR --> BUNDLE
  end

  subgraph DEVICE["Android · Expo / React Native / TypeScript"]
    ROUTES["Expo Router<br/>Oggi · Pratica · Archivio · Percorso"]
    UI["Screen components<br/>SVG layers + Reanimated + shared tokens"]
    SERVICES["Application services<br/>Daily reading · attunement · practice history"]
    CAL["Calendar / astronomy domain<br/>Astronomy Engine · Phugpa · Lahiri<br/>local civil date + configured timezone"]
    SELECT["Deterministic recommendation pipeline<br/>eligibility → score → stable ordering<br/>up to 10 candidates per category"]
    TIMER["Pure timer state transitions<br/>start / pause / resume / finish<br/>elapsed timestamps − pause intervals"]
    REFERENCE["Offline content consumers<br/>Archive · Ayurveda Studies"]
    IMPORT["KB bootstrap<br/>compare version + transactional replacement"]
    SQL[("SQLite · lungta.db<br/>records + settings + check-ins<br/>response caches + KB mirror")]
    HTTP["Typed HTTP boundary<br/>v2 discriminated payloads<br/>AbortController · 30 s client timeout"]
    KEY["SecureStore<br/>Worker access key"]
    BACKUP["Manual backup / restore<br/>scrypt → AES-256-GCM<br/>validated transactional import"]

    ROUTES --> UI --> SERVICES
    SERVICES --> CAL
    SERVICES --> SELECT
    SERVICES --> REFERENCE
    SERVICES <--> SQL
    UI --> TIMER
    TIMER -->|"completed session ≥ 120 effective seconds"| SQL
    SQL <--> BACKUP
    BACKUP -.->|"invalidate pending attunement generation"| SERVICES
    CAL -->|"public facts + source IDs"| HTTP
    SELECT -->|"explicit confirmation + candidate snapshot"| HTTP
    KEY --> HTTP
    HTTP -->|"validated result / explicit failure"| SERVICES
  end

  BUNDLE --> IMPORT --> SQL
  BUNDLE --> SELECT
  BUNDLE --> REFERENCE
  BUNDLE --> CAL

  subgraph EDGE["Cloudflare Worker · /consiglio"]
    AUTH["POST-only route<br/>X-Lungta-Key authentication"]
    CONTRACT["Discriminator + request validation<br/>field allowlists + shared UTC quota"]
    KV[("Cloudflare KV<br/>daily request counter + TTL")]
    ADAPTER["Model adapter<br/>JSON response format<br/>candidate-ID / source-ID validation"]
    AUTH --> CONTRACT --> ADAPTER
    CONTRACT <--> KV
  end

  HTTP -->|"HTTPS POST /consiglio"| AUTH
  ADAPTER -->|"validated JSON response"| HTTP
  PROVIDER["OpenRouter → configured model<br/>provider API key remains server-side"]
  ADAPTER <-->|"chat completions API"| PROVIDER
```

### Two AI flows, two data contracts

The public reading and the personal suggestions use the same endpoint with separate discriminators and caches. A `lettura_giorno` request carries the local date, timezone and sourced public facts. A `sintonia` request carries a confirmation ID, approved emotion/body-zone labels, the allowed practice context and candidate lists for `corpo`, `mente` and `spirituale`. Legacy daily-advice and full-moon-reflection requests remain supported by the endpoint.

The client derives candidates from the bundled KB. Eligibility excludes unverified content and applies the current tradition, initiation/transmission and contextual restrictions. Ranking is deterministic, including stable ID-based tie-breaking. Each category supplies at most ten candidates. For a populated category, the model must return exactly one candidate ID; an empty category must return `null`. Both the Worker and the client reject responses outside those constraints. Empty candidate lists across all three categories produce a local response without a model call.

This is a constrained selection pipeline over structured content. There is no vector database or embedding retrieval in the current implementation. The Worker receives the candidate descriptions and sources needed for that request, rather than querying the device database or independently retrieving spiritual content.

### Cache identity and concurrency

Attunement identity is a SHA-256 digest of the local day, KB version, canonical selections and the safety-related context used by the implementation. Time-of-day scoring and changing practice totals do not independently invalidate that identity. Eligibility is checked again when a saved proposal is reopened.

Within a running client, equivalent confirmations share an in-flight promise. The latest confirmation for the day controls a serialised write queue; generation guards prevent responses started before a backup restore from writing over restored state. A validated response is retained in memory if only its SQLite write fails, allowing a persistence retry without another model request. The snapshot and response cache are written in one transaction.

The public reading uses a separate `(local day, timezone, fact fingerprint)` key. Before contacting the Worker, an `INSERT OR IGNORE` reserves that key with a usable local fallback. Reopening the screen or restarting after a failed request reuses the saved entry. Changing the public fact set produces a distinct key. These mechanisms control duplicate work on the client; the API does not provide a distributed exactly-once execution guarantee.

### Local state, time and restore

The timer domain is a set of pure functions over an immutable state containing start, end and pause timestamps. The UI refreshes a projection of that state; refresh intervals do not accumulate elapsed time. Effective seconds are calculated from the timestamps, subtracting paused intervals and capping the result at the requested duration. The session-saving threshold is 120 effective seconds.

KB compilation and runtime storage have different roles. Build-time validation produces the versioned JSON bundle used by recommendation and archive code. At startup, a version comparison refreshes its SQLite mirror transactionally. User records, presets, settings and caches are managed by the client-side persistence modules.

Manual backups export an allowlisted set of tables. A passphrase derives a 256-bit key using scrypt (`N = 65536`, `r = 8`, `p = 1`, 16-byte random salt); AES-256-GCM uses a fresh 12-byte IV. Restore validates known tables, actual columns and scalar values before replacing data in a transaction. This encryption applies to the exported backup file; the implementation does not add application-level encryption to the live SQLite database.

### Network and trust boundaries

The app's Worker key is read from SecureStore, with a client environment fallback. OpenRouter credentials remain Worker secrets. `EXPO_PUBLIC_*` values are embedded in client builds, so the shared Worker key is a single-user access mechanism rather than a multi-tenant identity system.

The Worker stores daily quota counters in KV and does not explicitly persist request bodies or generated text. Its current shared allowance is 30 requests per UTC day. KV counter updates are non-atomic, so simultaneous requests can exceed that allowance; it is an advisory single-user limit. Personal AI payloads and YouTube playback cross network boundaries, while the timer and bundled reference browsing run locally. Provider-side processing remains subject to the configured external services.

### Source map and verification

| Concern | Implementation and verification |
| --- | --- |
| Content compilation / bootstrap | [KB schemas and compiler](../scripts/kb/), [versioned import](../src/lib/kb.ts) |
| Eligibility / scoring | [candidate pipeline](../src/lib/consiglio.ts), [filters](../src/lib/candidate.ts) |
| Confirmation / race handling | [attunement service](../src/lib/sintonia.ts), [client HTTP contracts](../src/lib/workerSintonia.ts) |
| Daily facts / cache | [daily-reading service](../src/lib/letturaGiorno.ts), [calendar aggregation](../src/lib/calendarioUnificato.ts), [shared text validation](../shared/testoLettura.ts) |
| Time / audio lifecycle | [timer state](../src/lib/timer.ts), [session persistence](../src/lib/sessioni.ts), [audio adapter](../src/lib/suono.ts) |
| Backup / trust boundary | [encryption and restore](../src/lib/backup/), [Worker routing](../worker/src/index.ts), [model response validation](../worker/src/sintonia.ts) |

Jest and React Native Testing Library cover domain and screen behaviour; storage tests use SQLite in memory. Worker contracts are exercised with Vitest and simulated provider responses. The regression suites cover pause/background timing, cache validation, stale responses, backup restore, candidate restrictions and calendar boundaries. TypeScript checks and Android exports complement these tests. Device screenshots document appearance; they do not establish frame-time or background-audio guarantees.

## It began with a horse

The name Lung-ta means *wind horse*. The horse carrying the wish-fulfilling jewel became the centre of the visual identity, and an early test of how much detail an icon could keep.

Claude Artifacts prototypes and image studies explored possible directions. Clay figures, miniature dioramas and hybrid illustrations each suggested a different kind of app. The [original Claude artifact](https://claude.ai/artifact/YY7aR1QTW3KoKWUTASgpSF) remains part of that trail; opening it may require a Claude sign-in.

<p align="center">
  <img src="../design/prototipi/cavallo-1-argilla.png" width="30%" alt="Early clay wind-horse study" />
  <img src="../design/prototipi/cavallo-2-diorama.png" width="30%" alt="Early diorama wind-horse study" />
  <img src="../design/prototipi/cavallo-3-ibrido.png" width="30%" alt="Early hybrid wind-horse study" />
</p>

*Early exploratory images, before the final icon language.*

The first simplified SVGs lost too much. The horse became awkward, and the goddesses disappeared into abstract signs. That made the next brief much clearer: keep the figures recognisable, reduce their internal detail, and let colour and texture carry more of their character.

“More grain, less definition” became the useful instruction. The horse recovered its flowing mane and readable silhouette. Tārā and Sarasvatī returned as figures, with broad folds, restrained faces and generous areas of pigment. Each adjustment was judged at icon size as well as enlarged.

![The approved wind horse and Tārā studies at several sizes](../design/icone/campioni/confronto.png)

The references that finally made sense together were **The Midnight Gospel** for its unusual, textured colour world and **Headspace** for its approachable shapes and clarity. Their influence helped define an original set of twelve SVG assets: the app mark and eleven practice families. Inside each family, readable text does the work of distinguishing individual practices.

The iconography also had a boundary. Attributes had to come from the catalogue, a documented source or the supplied visual reference. The image-generation process was never an invitation to invent religious details. For the NgalSo elements, the colours follow the corresponding knowledge-base entries.

<details>
<summary>The complete original icon board and how it was made</summary>

![The twelve original icons on dawn and night test backgrounds](../design/icone/anteprime/tavola.png)

Dawn and night were contrast tests during icon development. The app later settled on a single blue environment.

Raster studies were generated with the integrated image-generation tool, then simplified into SVG geometry with remappable colour roles and a `0 0 48 48` viewBox. Grain lives in a separate texture so small silhouettes remain legible. The [catalogue](../design/icone/CATALOGO.md), [approved icon notes](../design/icone/LEGGIMI.md), [prompts](../design/icone/campioni/PROMPT.md) and [vector tools](../design/icone/strumenti/) preserve the process.

</details>

## Finding the blue

Once the icons had a material language, the rest of the app needed to feel related to them. Some early Home and Practice concepts leaned into luminous ribbons, elaborate lettering and a more immersive spiritual atmosphere. Seeing those directions side by side revealed how far the decoration could take over.

The direction became simpler and more specific. The next brief called for the friendliness of the icons, an abstract landscape, and text that could sit inside it naturally. The blue went through its own adjustments: lighter, more electric, slightly darker; too much grain, then too little, then a texture that belonged across the whole page.

The resulting **Flusso** prototype gave the app a continuous world. Sage and coral shapes enter from the edges. Broader layers of blue hold the centre. Warm ivory brings light into the moon, words and controls. The background continues beneath navigation, with a small amount of scroll parallax giving the layers depth.

The palette settled around deep electric blue **`#1B36A6`**, ivory **`#FBF4E6`**, sage **`#7FA595`**, coral **`#D9785F`**, ochre **`#E8B65A`** and muted blue **`#3E5E6E`**. Those colours connect the icons to the screens. **Nunito Sans** gave the organic layouts their large, simple headings and softer reading voice; Lora remains in parts of the earlier interface.

The approved prototype became the binding implementation reference. Its SVG paths and colour pairs were carried into the native scene layers, rather than approximated with a new drawing. The [frozen HTML reference](../design/prototipi/organica-approvata/riferimento.html), [native backgrounds](../src/ui/organica/fondali.json) and [shared tokens](../src/ui/organica/tokens.ts) make that translation inspectable.

## Oggi: enter through the day

The Home screen starts with the moon. Earlier compositions had more scenery around it; the final direction kept a matte sphere, soft light, visible grain and its actual illuminated phase. The lunar day sits close enough to read as part of the same composition.

Below it, Oggi gives the day a short reading. This part evolved too. Technical values and unexplained calendar names made the screen feel like a data export. The aim became to explain the relevant Tibetan, Western, Vedic or seasonal reference in everyday language, with sources available for a closer look. Astronomical facts and the meanings attributed by a tradition remain distinguishable.

The personal check-in follows that public reading. “Come mi sento” and “Dove lo sento” offer optional, multiple selections. Exploring them stays local; confirming asks for suggestions. The three areas — body, mind and spiritual practice — share a row, with one proposal visible at a time. This gives the page a sequence: encounter the day, notice your own state, then decide what to do.

The coloured forms remain at the edges while all of this happens. They provide continuity through a long page without making every piece of content into a separate card.

## Pratica: carry the same world into a choice

The first practice screen felt sparse beside the approved Home. The next iteration brought the same care and sense of place to a different arrangement of shapes. The sage curve and coral form became a new composition in the same blue world.

At its centre is a large number. Choosing ten, fifteen or thirty minutes should feel immediate. The surrounding controls stay simple, the selected duration becomes a warm disc, and the ivory “Inizio” button gives the page a clear next step. Presets and morning sequences extend that choice without replacing it.

## The timer: leave room for the practice

Starting a session changes the role of the interface. The illustrated shapes and bottom navigation recede. The blue and grain remain, with the time, the practice name and a few controls. The transition keeps the app recognisable while leaving far less to look at.

The short quotation above the countdown was another small, deliberate decision. It moved out of a separate content block into a quiet, centred position. Its scale matters: it should be there when you want to read it, while the time remains the central element.

The same restraint carries into the behaviour. The timer calculates time from timestamps and pauses. A session is recorded after at least two effective minutes. Afterwards, a note and an emotion check-in are optional. Percorso lets you return to that record without streaks, badges or a penalty for an empty week.

## A detour through emotion and Spline

The emotion interaction took a much less direct path. The brief called for selections that felt tangible and belonged to the illustrated world. We explored a signal, a membrane and an orbit before trying a continuous particle wave.

<p align="center">
  <img src="../design/prototipi/sintonia-unica/01-segnale.png" width="28%" alt="Generated signal concept" />
  <img src="../design/prototipi/sintonia-unica/02-membrana.png" width="28%" alt="Generated membrane concept" />
  <img src="../design/prototipi/sintonia-unica/03-orbita.png" width="28%" alt="Generated orbit concept" />
</p>

*Comparison mockups used to choose a direction.*

An orbit that looked convincing as a still became an awkward contour in the app. A wave offered another possibility: several emotions could influence one field, changing its amplitude, spacing and irregularity. The body zones added a small local variation. These were expressive visual parameters; they did not represent a measured physical frequency or a diagnosis.

![The archived single-wave browser prototype](../design/prototipi/sintonia-onda/anteprima-desktop.png)

Spline opened a separate phase of experiments with depth, matte material, spring-like deformation and distinct emotional shapes. The work moved from 3D button studies toward a coloured particle flow and a layered sphere. It was useful to see those ideas as objects and materials before deciding how much of them belonged in everyday use.

<p align="center">
  <img src="../docs/showcase/spline-emotion-flow.jpg" width="44%" alt="Direct capture of the Spline particle-flow study" />
  <img src="../docs/showcase/spline-emotion-sphere.jpg" width="44%" alt="Direct capture of the neutral layered sphere in Spline" />
</p>

*Actual Spline scene captures. Left: the particle-flow study. Right: the neutral state of the later sphere. These are editor renders.*

The particle flow and emotion-form studies are documented by the approved captures above. The experiments led to a native GL implementation, then the interface was simplified again. The current app keeps the emotion and body-zone buttons and their local history; the sphere, GL renderer and Three.js dependency have been removed. The captures document the experiments, rather than a feature still present in the app.

## Building with a team of agents

Development used **herdr**, with **Opus 5.5** as orchestrator and specialised agents including **Astra** for graphics and visual exploration and **Sol** for development. Claude and GPT/Codex contributed across the project. These names describe the development setup; the model used by the app's optional AI features is configured separately.

The work started with questions. The “grill-me” interviews helped turn impressions such as “more spiritual”, “too empty” or “the shapes feel detached” into choices we could actually test. Written decisions became PRDs and vertical slices. Agents could then work on graphics, development or source research while sharing the same product constraints.

Human review continued throughout: selecting references, rejecting images, testing screens and deciding which compromises were acceptable. A prototype could establish the composition; using it on a phone exposed different problems. A good-looking still could fail in motion. Those observations went back into the next iteration.

Tests, TypeScript checks, Android exports and independent reviews supported implementation. The public [contributor instructions](../CLAUDE.md) and [workflow skills](../.agents/skills/) document the development method. Internal planning, handoffs and personal context are excluded from this independent example.

## Keeping the knowledge useful

The archive is the quieter half of the project. Practices and study references have sources, verification states and explicit requirements. Tibetan Buddhist Gelug/NgalSo, Śaiva and Śākta material, yoga and Ayurveda retain their own context. Verification records document a comparison with sources; they do not confer an initiation or establish a medical effect.

Ayurveda Studies developed into an offline reference organised around time of day, season and optional selections. It can be opened to study or look something up, without making a model request. Source documents are referenced without redistributing private or copyrighted files.

Personal records live in SQLite on the device. Optional AI suggestions send the documented selection and practice context to a configured service; the public daily reading receives public calendar facts separately. The app filters and scores candidate practices in code before the model selects and explains from that set. YouTube and generated text require a connection. The timer and bundled reference material work offline.

<details>
<summary>Technical notes and running the project</summary>

The app targets Android and uses Expo, React Native, TypeScript, Expo Router, SQLite, SVG and Reanimated. `astronomy-engine` supplies astronomical calculations; traditional calendars retain their own conventions and documented coverage. The knowledge base is authored in Markdown/YAML and compiled into the app.

```text
app/                  Routes and tab navigation
src/schermate/        Screen implementations
src/ui/               Components, illustration layers, fonts and textures
src/lib/              Timer, storage, calendars, filters and AI contracts
knowledge/            Source-backed content in Markdown/YAML
scripts/kb/           Content schema, validation and compilation
worker/               Optional Cloudflare/OpenRouter proxy
design/               Icons, prototypes, prompts and design decisions
docs/showcase/        Approved app screenshots and image provenance
```

Install the locked dependencies before starting Metro. The repository's `.npmrc` supplies its peer-dependency setting. Use the Node version required by the installed Expo SDK and an SDK-compatible Android environment or EAS preview APK.

```bash
npm ci
npm start
npm test -- --runInBand
npx tsc --noEmit
npm run kb
npm run docs:build
```

The optional Worker has its own dependency tree and checks:

```bash
cd worker
npm ci
npm test
npm run typecheck
```

[EAS profiles](../eas.json) define internal preview builds. This independent example uses a generic app identity and has no linked EAS project; configure your own Expo project and backend before deployment. For optional AI features, copy [`.env.example`](../.env.example) to `.env` and follow the [Worker setup](../worker/README.md). Provider API keys belong in Worker secrets. `EXPO_PUBLIC_*` values are embedded in client builds and must never contain a provider API key.

To inspect the approved HTML prototype, serve the repository locally after installing dependencies and open `/design/prototipi/organica-approvata/riferimento.html`. The icon preview at `design/icone/anteprima.html` also opens directly from disk. GitHub displays the HTML source rather than running it.

Image origins and capture limitations are recorded in [the showcase notes](../docs/showcase/README.md). Browser studies, generated mockups, Spline renders and author-supplied Android screenshots are identified separately.

</details>

## Compact screens and physical keyboards

Lung-ta also supports short, nearly square Android screens, including the
[Unihertz Titan 2 Elite](https://www.unihertz.com/products/titan-2-elite)
(1080 × 1200 physical pixels). Layout decisions use the available **logical** window,
safe-area insets and system font scale, rather than a device name or a fixed pixel density.
The compact layout applies below 600 available logical pixels in height or at an
available height-to-width ratio of 1.35 or less; taller portrait phones retain their
existing layout.

The blue, grain, fonts, moon rendering and illustrated backgrounds are unchanged.
On compact screens, the moon and lunar day share a row when text scaling allows it,
the duration chooser uses less vertical space, and the timer's Pause/Finish controls
stay below the scroll area. Archive family headers are smaller, and the tab bar
reserves less height while accounting for enlarged system text. Content remains
scrollable; larger fonts are not disabled to force a screen to fit.

The weekly tracker scrolls horizontally when seven usable day columns cannot fit.
Day cells and navigation arrows keep at least 44 logical pixels of touch area.
Settings duration controls stack below their labels on compact windows. Form fields
stay inside the page instead of switching to Android's fullscreen text editor, and
long button labels wrap within the available width.

**Search without a network connection:** open **Archivio**, type a name or topic,
then press **Enter** to open the first result. On compact windows the search field
receives focus when entering or returning to the Archive root. Search ignores accents
and case, matches all query words across names and content, includes locally saved
practices, and preserves the existing visibility restrictions. Going back from a result
restores the query; Android Back clears an active query before leaving the root.

Use **Tab / Shift+Tab** to move between focusable controls and **Enter** to activate
the focused control. Android also supplies directional focus navigation where the
current control permits it. A cream outline identifies focused buttons without changing
their selected state. Text entry and submission use native `TextInput` events;
there are no global letter shortcuts, and no dependency on Android hardware keys
being reported through `onKeyPress`.

Automated checks cover offline search, opening and returning from results, compact timer
controls, and visible focus. The Android JavaScript bundle is checked separately from
on-device input and visual testing. A physical Titan remains the final check for its
keyboard firmware, chosen display density, font size and system keyboard settings.

## Credits and reuse

Product direction, curation and final visual decisions were human-led. The Midnight Gospel and Headspace are named as visual references; this independent project is unaffiliated with them. AI collaboration and prototyping tools are described above.

Spiritual texts, teachers, videos and research sources retain their attribution in the knowledge base. Linked videos remain hosted by their publishers. Bundled audio credits and licences are in [the audio notes](../src/audio/LICENZA.md). Image prompts and procedural texture provenance are documented beside the assets.

Lung-ta is a personal, non-commercial project. No general open-source licence has been granted. Public visibility permits inspection and does not grant blanket reuse rights to code, illustrations or third-party material.

The in-app **Come l’ho fatto** page is generated from this document with `npm run docs:build`. Its images, fonts and the architecture diagram are embedded in a local HTML asset. The viewer opens it from Settings without enabling JavaScript or loading remote images.
