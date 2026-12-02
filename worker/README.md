# Optional AI Worker

A Cloudflare Worker forwards validated requests to OpenRouter. It does not host the knowledge base or persist request bodies or generated text.

## Request boundary

`POST /consiglio` requires `X-Lungta-Key`. Current v2 request types are `lettura_giorno` (public dated facts and sources) and `sintonia` (confirmed selections, practice context and candidate lists). Legacy daily-advice and full-moon-reflection requests remain supported. The root [architecture section](../README.md#technical-architecture) describes the client/server boundary.

The Worker validates the request discriminator and allowed fields, applies a shared daily quota and validates structured model output. Selected practice IDs must belong to the supplied candidate lists; cited fact IDs must belong to the supplied facts. The client also validates responses and rechecks eligibility.

| Status | Meaning |
| --- | --- |
| 200 | Valid structured response |
| 400 | Invalid JSON or request contract |
| 401 | Missing or invalid Worker access key |
| 404 | Unsupported method or route |
| 429 | Shared UTC daily allowance reached |
| 502 | Provider failure or invalid model response |

The KV counter is non-atomic and intended for a single-user deployment. It is not a hard concurrent per-user rate limit.

## Configure a separate deployment

```bash
cd worker
npm ci
npx wrangler login
npx wrangler kv namespace create LIMITI
# Put the returned namespace ID in wrangler.toml instead of DA_CREARE.
npx wrangler secret put LUNGTA_KEY
npx wrangler secret put OPENROUTER_API_KEY
npm run deploy
```

Configure the app's local `.env` using `.env.example` with your own Worker URL and access key. Provider credentials belong only in Worker secrets. Values prefixed `EXPO_PUBLIC_` are embedded in client builds.

The `MODELLO` setting in `wrangler.toml` selects the OpenRouter model. Requests use the existing chat-completions endpoint with a JSON response, without streaming.

## Check locally

```bash
npm test
npm run typecheck
npx wrangler dev
```

Local Worker secrets belong in `.dev.vars`, which is ignored by Git. No account identifiers, namespace IDs or credentials for an existing deployment are supplied in this example.
