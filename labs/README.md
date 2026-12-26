# Tickerz Labs

[Experiments](https://labs.tickerz.com/) · [Methods](https://labs.tickerz.com/methods) · [Machine index](https://labs.tickerz.com/research.json)

Labs is a separate Next.js project rooted here. It uses the public Tickerz homepage stylesheet (the deployed bundle without its font declarations), Geist, Marcellus and Phosphor, with the carved objects of `brand/objects`. No Tickerz database access. The wall of tablets runs the naming game of [Baronchelli and others (2006)](https://arxiv.org/abs/physics/0509075) in the visitor's browser (`engine/population.ts`). Its agents are simple rules, not language models, and it is not one of the results below it.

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

Cloudflare Worker worker/research.mjs needs a dedicated KV binding LOG and Workers AI binding AI. Its scheduled handler runs every two minutes. It calls three public Labs endpoints and writes a rolling window of 48 rounds and strategy totals to KV. Only the timer can invoke the models. Results may lag due to caching. The learner estimates average route scores by conflict count and only sees the current outcome after choosing. Model answers are optional. Scheduled runs are separate from user requests. This is a simulation, with a separate regression check on archived claims. No production rule changes automatically.

The same timer asks Granite to propose a new Genesis experiment. A repeated, invalid or missing design triggers algorithmic mutation of a prior experiment. The previous result is included in the next prompt. See the last 32 designs in research.recent. The public tock replay endpoint accepts data from a fixed grammar. It never runs submitted code. Only shorter, equivalent expressions checked with the tock compiler can join the active library of up to 1,024 expressions. The compiler checks each match again. To bypass this optimization, add `&mode=baseline` to a request like [this one](https://tock.tickerz.com/api/optimize?mask=55555555). The original generator remains available if the network is down. The test suite can additionally execute emitted Rust and run Lean with TOCK_RUSTC and TOCK_LEAN.

At 720 scheduled runs per day this uses 720 KV writes and at most 720 requests per model with output limits of 16 tokens for Llama and 90 for Granite. The worker reserves estimated units per UTC day and stops requesting inference at 8,000 units. This is a local estimate and cannot enforce a billing cap across services. Account quotas are shared. Check [Workers AI rates](https://developers.cloudflare.com/workers-ai/platform/pricing/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/) and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/). Disable the trigger to stop new runs.

The Worker runs in the Tickerz Cloudflare account. Its name, bindings and timer are in `worker/cloudflare.config.ts`. From `labs/worker`, `npm ci && npm run check` builds it without uploading and `npm run deploy` publishes it. Results stay in KV across deploys.

The two canonical HTML pages appear in the sitemap. The API catalog, OpenAPI description, text guides and datasets support direct use. See [Google Search](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI crawlers](https://developers.openai.com/api/docs/bots), [RFC 9727](https://www.rfc-editor.org/rfc/rfc9727.html), [llms.txt](https://llmstxt.org/), [Base UI](https://base-ui.com/react/components/tabs) and [Vercel design guidance](https://vercel.com/design/guidelines).

## Forecast transfer

Use Node 24. From labs, pass the path to a local copy of the December 13 release of
[the public catalog](https://tickerz.com/rules/catalog.json). Save catalog.json in that directory and
each research entry with a history under its lowercase ticker, keeping the filenames history.json, rule.json
and count.ts from the catalog. Keep the original bytes. The generator reads these files as data. The output
contains the input hashes. A newer snapshot may give different results.

```sh
node scripts/transfer.mjs /path/to/rules > /tmp/transfer.json
cmp /tmp/transfer.json public/transfer.json
```

See /methods#transfer. The two date ranges are half open. The loss fields sum 60 times each observation's mean
pinball loss over the three quantiles. Divide by 60 times n for the average. Input hashes identify the snapshot
and rule bindings. They cannot attest to publisher completeness. Consumers should verify a reviewed copy before
using the decisions. No executable code is taken from a public feed.

## Forecast transfer on first counts

The research histories above can include revisions. `engine/first-counts.mjs` runs the same scoring and vote on
first published counts: Tickerz keeps each as `settlement_value` with its `proof_day` at
[/api/virgil/inputs](https://tickerz.com/api/virgil/inputs). `engine/inputs.json` keeps the daily series of one read
(December 14, 2026, rows from March 1) with the sha256 of the bytes read and each source host from the Tickerz
registry. A count recorded weeks after its day can already hold revisions, so the live column scores only days
recorded within seven days, forecasts only from counts recorded at least seven days earlier, and gives the vote the
same counts. The sealed column scores every recorded count.

```sh
node scripts/first-counts.mjs engine/inputs.json > /tmp/transfer-first.json
cmp /tmp/transfer-first.json public/transfer-first.json
```

## Design tokens

Every token value comes from tickerz `packages/tokens/tokens.json`. Run `npm run tokens` in the tickerz checkout, then
`npm run tokens` here (`TICKERZ_DIR` names the checkout, default `../../tickerz`). It copies the generated
`src/app/tokens.css` to `app/tokens.css` and removes every token value from `public/tickerz.css`, which keeps only the
homepage component rules. To refresh those rules (last on Dec 15 2026), build tickerz, join the CSS files its
`.next/server/app/index.html` links, in order, into `public/tickerz.css` without the `@font-face` rules (Labs loads
its own fonts), run `npm run tokens`, and check that every class Labs uses is still defined. `npm test` fails when `app/style.css` sets a color, spacing or type size by hand, and when
the copy no longer matches the checkout.
