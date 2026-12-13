# Tickerz Labs

[Experiments](https://labs.tickerz.com/) · [Methods](https://labs.tickerz.com/methods) · [Machine index](https://labs.tickerz.com/research.json)

Labs is a separate Next.js project rooted here. It uses the public Tickerz homepage stylesheet (the deployed bundle without its font declarations), Geist, Base UI tabs and Phosphor. No Tickerz database access. The moving field uses performance with eight random examples for its stroke heights. It is an illustration.

## Reproduce

Run from labs with Node 24. Build the native compiler once with cargo build in the repository root before the rule checks.

```sh
npm ci
node scripts/batch.mjs neural
node scripts/batch.mjs memory
node scripts/audit.mjs
node scripts/check-rule.mjs
npm run replay
npm test
npm run build
npm start -- -p 3030
# In another shell, with Playwright Chromium installed
npm run e2e
```

For a proposed change run `node scripts/check-rule.mjs ../rules/layoffs.shi` with the proposed .shi path. This runs the counter emitted by the local compiler on the archived US Department of Labor file. A mismatch against Tickerz’s published values prints the first differing week and exits with status 1. Matching this file alone cannot establish equivalence.

The engine mirrors the First Contact sources and generated counter so the deployment can build from this directory alone. The tests compare the files with the originals. The week fixtures retain only st, rptdate and c3, paired with the archived weekly totals under tests/fixtures/rules. Neural and memory batches use seeds 10001 through 14096. The migration sweep uses seeds 1 through 128. See the scripts for selection and scoring.

## Research loop

Cloudflare Worker worker/research.mjs needs a dedicated KV binding LOG and Workers AI binding AI. Its scheduled handler runs every two minutes. It calls three public Labs endpoints and writes a rolling window of 48 rounds and strategy totals to KV. Only the timer can invoke the model. Results may lag due to caching. The learner estimates average route scores by conflict count and only sees the current outcome after choosing. Model answers are optional. Scheduled runs are separate from user requests. This is a simulation, with a separate regression check on archived claims. No production rule changes automatically.

At 720 scheduled runs per day this uses 720 KV writes and up to 720 short inference requests with 16 output tokens each. Account quotas are shared. Check [Workers AI rates](https://developers.cloudflare.com/workers-ai/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Disable the trigger to stop new runs.

The two canonical HTML pages appear in the sitemap. The API catalog, OpenAPI description, text guides and datasets support direct use. See [Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI crawlers](https://developers.openai.com/api/docs/bots), [RFC 9727](https://www.rfc-editor.org/rfc/rfc9727.html), [llms.txt](https://llmstxt.org/), [Base UI](https://base-ui.com/react/components/tabs) and [Vercel design guidance](https://vercel.com/design/guidelines).
