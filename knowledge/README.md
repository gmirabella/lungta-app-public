# Knowledge base

Each entry is Markdown with YAML metadata, validated by the schemas and compiler in [`scripts/kb/`](../scripts/kb/). The practice content and sources are included in this public example. Internal review bodies are omitted, individual provenance notes are generalised, and `src/kb/kb.json` is compiled from the public entries.

## Content rules

- Every entry has a source and an explicit verification status.
- `DA_VERIFICARE` entries are excluded from automatic suggestions.
- A verified entry records a documented source comparison. It does not establish clinical efficacy or grant an initiation or transmission.
- Preserve each tradition's context and requirements. Public availability of a video does not establish that its viewer has received a transmission.
- Editorial timings and adaptations remain distinguishable from the source.
- Informational references are available for study and are not executable recommendation candidates.
- Do not invent missing instructions, mantra, iconography or sources.
- Respect third-party copyright and restrictions on religious texts.

Source attribution lives with each entry. Internal validation logs and personal research context are not included in this repository.

## Build

```bash
npm run kb
```
