# typeshi.tickerz.com

The programming language and compiler from Tickerz. Live at https://typeshi.tickerz.com.

- Edit one program in structured English, code or JSON with the parsers from [the benchmark](../bench/evolve/tree.mjs). The prototype checks for a lossless round trip. The Solana playground uses the separate production compiler.
- Run the public counting code for two Tickerz indexes on [archived city data](public/recount/README.md). The counters in `src/generated/recount/` and their license come from [Tickerz Open](https://github.com/tickerzhq/tickerz-open/tree/617f64c9120fae4fec965a21b5388365aa00cc5b/oracle/src/data/typeshi/factory) at commit `617f64c`. Keep them byte-for-byte identical. Change the snapshots and tests together.
- Check the weekly claims rule against the archived [final report](https://tickerz.com/api/v1/indices/LAYOFFS/report?period=2026-11-28). During sync the build compares the report hash, rule hash and count to repository evidence.
- Import a local CSV in the Lean playground. The receipt identifies the resulting date extract. The user can download the rule, normalized CSV, proof and receipt. Lean verifies counts over the supplied dates independently.

```sh
npm ci
npm run web          # compile web/*.shi to Next.js routes, navigation and a Lean certificate
npm run dev          # writes the tokens, syncs content from the repo, then next dev
npm run typecheck
npm test             # design tokens, the scale check, contrast in every theme
npm run build
PW_CHROMIUM=/path/to/chrome npm run e2e   # or drop PW_CHROMIUM after `npx playwright install chromium`
```

How it looks and why: [`DESIGN.md`](DESIGN.md). Every color, type step, space step, corner and duration is a design token in [`tokens/`](tokens) (W3C DTCG 2025.10). `npm run tokens` writes `src/app/tokens.css` and `src/lib/tokens.ts` from them, and `npm run icons` draws every icon (the `fn` tile) from the same colors; `npm test` fails if any of those drift or if a stylesheet sets a value by hand. Every page's share card is drawn at build from `src/lib/card.tsx` with real compiler output, and `/built` says how all of it is made. The tokens are public at `/tokens/typeshi.resolver.json`, and the language is on one page for AI agents at `/llms.txt`.

## The site in typeshi

Edit the [web programs](web), then run `npm run web`. The dev and production builds also run
this step. [home.shi](web/home.shi) sets section order, copy, actions and data bindings.
[navigation.shi](web/navigation.shi) defines the menu and footer. Each screen supplies its own
React blocks. Next.js renders those blocks and handles client interactions.

The [adapter](scripts/web.mjs) uses the released syntax for `deadass` constants. The real
`typeshi.wasm` compiler emits Rust. [The reader](scripts/web-ast.mjs) parses the constants
in that output. The site supplies the Page, Block and navigation constructors and checks their
names, arguments and internal destinations before emitting TSX. These constructors belong to
this build adapter. The CLI still targets Anchor and the documented rule outputs.

Commit the generated `src/app/**/page.tsx`, `src/generated/web.json` and `public/site.lean`
with the source changes. `npm test` checks reproducibility. Run `lean public/site.lean` with
Lean 4.36.0 to check uniqueness of the concrete public paths and membership of the internal
navigation targets. The web build supplies these lists. Lean does not check extraction, HTML,
fragment identifiers or network availability.

## How it stays honest

- **The compiler is the compiler.** `wasm/` wraps `typeshi::transpile` for `wasm32-unknown-unknown`. `npm run wasm` rebuilds it (needs `rustup target add wasm32-unknown-unknown` and `cargo install wasm-bindgen-cli` at the version in `wasm/Cargo.lock`). The output, `public/typeshi.wasm` and `src/wasm/`, is committed so Vercel never needs Rust.
- **Nothing is retyped.** `scripts/sync.mjs` runs before every build and writes `src/generated/content.json` from the repo: the examples, `BANNED`, `FIXED_ERRORS`, the escalation and fud lines, the README's keyword table, and the editor's keyword lists from the VS Code grammar. It runs every example through the wasm and fails the build if the result differs from the committed `lib.rs`, or if the grammar and the compiler disagree on the banned moves. The home's phrasebook (lines of `gm_counter` beside the Rust they become) is checked the same way: each pair must be a whole line of the program and a whole line of what the compiler writes for it.
- **The tour is test data.** Each lesson is a folder in `tour/`: `lesson.md` (a few `key: value` lines, `---`, then the text), `start.shi` and `solution.shi`. The header names a `chapter` and `title`, then what passes: `check: ok` plus any `rust: <text>` the generated Rust must contain, `check: error` plus `error: <text>` an error must say, or `check: warning` plus `warning: <text>` a warning must say. The build runs both files through the compiler and fails if a lesson starts out already passing or its solution doesn't pass. To add a lesson, add a folder; the number in its name sets the order.
- **CI runs it all.** The `site` job in `.github/workflows/ci.yml` runs the wasm bridge's tests, the type check, the token and contrast tests, the build, and the Playwright suite (desktop and phone, axe in both themes, 320 px, 44 px touch targets, no field under 16 px on a touch screen, and no sideways scroll at 320 to 430 px before or after you use a page).

If you change the compiler: `npm run wasm`, then commit `public/typeshi.wasm`, `src/wasm/` and `src/generated/`.

The README's playground picture (`brand/playground-*.png`) is the real site: `BASE_URL=http://localhost:3100 node scripts/readme-shot.mjs` against a running build retakes it.

## Lean replay

Open `/play/lean` from the playground to count daily CSV rows with the browser compiler. The default sample is two days of date-only records from the City of New Orleans [Permits dataset](https://data.nola.gov/d/rcm3-fn58). The full city source uses CC0 1.0.

Generate and download `replay.lean`, then run `lean replay.lean` with Lean 4.36.0. The playground also exports an unsigned `receipt.json` containing the date window, readings, hashes for the rule, counter bindings and supplied CSV, and the Lean source. Both downloads stay local. The receipt has `checked: false` because the browser exports the proof without running Lean. Lean checks that its tally from normalized dates agrees with the list of reported readings. It does not check CSV parsing or the authenticity of the supplied source.

## Deploy

Vercel, root directory `site`. Public pages are static. Shared programs at `/p/[code]` render on request. The site loads the compiler as `/typeshi.wasm?v=<hash of its bytes>` (`src/generated/wasm.ts`, written by `scripts/sync.mjs`), so every build is a new URL: that one is cached for a year, and the bare `/typeshi.wasm` is never kept (see `next.config.ts`). Before, a visitor who came back within the hour ran the previous compiler.
