<p align="center"><img src="icone-app/icon.png" width="80" alt="Lung-ta wind horse" /></p>
<h1 align="center">Lung-ta</h1>
<p align="center">Meditation and daily practice for Android keyboard phones.</p>

<p align="center"><img src="docs/showcase/titan-2-elite-pro-timer.png" width="900" alt="Illustrative Titan 2 Elite Pro mockup showing the Lung-ta fifteen-minute timer chooser" /></p>

*Titan 2 Elite Pro device mockup with the timer interface. This is an illustration, not a photograph or a device screenshot.*

Lung-ta combines a meditation timer, a searchable practice library, an emotion check-in and daily calendars. It is designed around compact, nearly square screens and a physical keyboard, with the same blue, grain and illustrated world across the app. The interface is in Italian.

## What you can do

- **Oggi:** see the lunar phase and the day's reading, select how you feel and where you feel it, then confirm to request suggestions for body, mind and spiritual practice.
- **Pratica:** set a timer, choose a saved practice or follow a morning sequence. Pause and Finish remain reachable on short screens.
- **Archivio:** browse practice families, search names or topics offline, read instructions and sources, or save your own practices. Ayurveda Studies groups study notes and daily routines.
- **Percorso:** review practice sessions and training, browse the weekly tracker and filter calendar traditions.
- **Impostazioni:** adjust calendar location, active traditions and optional cycle settings; export or restore an encrypted backup.

## Built for keyboard phones

The layout is optimised for the [Titan 2 Elite](https://www.unihertz.com/products/titan-2-elite) and the near-square form factor shared by the [Titan 2 Elite Pro](https://www.unihertz.com/products/titan-2-elite-pro). Other Android keyboard phones, including [Clicks Communicator](https://clicksphone.com/communicator), are design targets. Clicks Communicator has not yet been tested on hardware.

The app responds to the available window and system text size. It uses compact spacing, smaller illustration headers, wrapping labels and a shorter navigation bar. The weekly tracker scrolls horizontally when the days cannot fit comfortably. Text fields stay within the page rather than opening Android's fullscreen editor.

### Using the keyboard

| Action | How |
| --- | --- |
| Search practices | Open **Archivio** and type a name or topic. The search field receives focus on compact screens. |
| Open the first search result | Press **Enter**. |
| Move between controls | Use **Tab** and **Shift+Tab**. A cream outline shows the focused control. |
| Activate a focused control | Press **Enter**. |
| Return from a result | Use Android **Back**; the query is preserved. Back again clears the query. |

Search ignores case and accents and works without an AI service or an internet connection. Directional navigation and scrolling also depend on the keys exposed by the phone's Android keyboard. There are no global letter shortcuts that interfere with typing.

## Getting started

1. Install a release APK supplied by the maintainer. Android may ask permission to install downloaded apps.
2. Open **Pratica**, choose a duration and press **Inizio** to use the timer immediately.
3. Open **Archivio** to find a practice and its sources.
4. Open **Impostazioni** from Oggi to configure the calendar location and any optional preferences.

The repository is a public source example; it does not include signing credentials or a preconfigured AI backend. To build your own APK or run with Expo, see the [development notes](docs/COME_L_HO_FATTO.md).

## Offline and online

The timer, bundled library, offline search and local practice history work on the phone. Calendar calculations and a local daily-reading fallback are also available without a connection. Fresh AI suggestions require a configured backend; YouTube and other linked content require internet access. You can use the timer and library independently of those services.

Practice history and settings are stored on the device. When AI features are configured, selected context is sent to the configured Worker and model provider to generate responses. Backup and restore are manual; the backup is encrypted with a passphrase you choose.

## How it was made

The design experiments, icon studies, Spline prototypes, technical architecture and development process are in [Come l’ho fatto](docs/COME_L_HO_FATTO.md). The same story is available inside the app under **Impostazioni → Come l’ho fatto**, including its images offline.

Image sources and the distinction between screenshots, prototypes and the device mockup are documented in the [showcase notes](docs/showcase/README.md).

This is an independent project, unaffiliated with Unihertz or Clicks. It contains no personal context or deployment credentials; see [public snapshot boundaries](PUBLIC_SNAPSHOT.md).
