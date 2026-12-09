# 2026-12-09: typeshi site and rule compiler, handoff

Session: the typeshi chat (rule codegen for the Tickerz factory, then the site rebuild). Written to be picked up cold.

## Shipped

- [#45](https://github.com/tickerzhq/typeshi/pull/45) (merged): `no_cap` rules read JSON (`read json "url" { rows at "a.b"; ... }`), strict JSON parser in `src/rule.rs`, both counters (Rust `typeshi count` and generated `count.ts`) agree.
- [#46](https://github.com/tickerzhq/typeshi/pull/46) (merged): `count rows;` for event logs, `open until the day is over;`, the period read from the first 10 characters of a timestamp (Socrata floating_timestamp). Tests in `tests/rule.rs`.
- [#49](https://github.com/tickerzhq/typeshi/pull/49) (site, merging once CI is green; Sami said merge): typeshi's own identity back (lime `fn` tile, near-black, heavy Geist) in `site/tokens/*.json`, icons and `site/public/brand/kit`; the home rebuilt as the README header at screen size (`lock in fn.`, the real `rug!` roast from `brand/preview.txt`, slang beside its Rust, exploits with their errors, the `$LAYOFFS` rule refused with SHI009); the wasm gains `rule(src, file)` (`site/wasm/src/lib.rs`, tests in `site/wasm/tests/bridge.rs`) and `site/scripts/sync.mjs` computes the rule hash and drift error at build time; `ROADMAP.md` and `/roadmap`; `llms.txt` has a Rules section; `site/DESIGN.md` describes the look.

## Open, and on whom

- If #49 is not merged when you read this: it needs only green CI and a merge. Agents' merge calls were blocked by the permission classifier once; Sami can press merge.
- No Vercel preview posts on PRs for this repo, and the Vercel connector in agent sessions cannot see the typeshi project. Verifying the deployed site needs Sami's Vercel access.
- Sami's verdict on the #49 design is not in yet. He rejected three earlier versions; the current one follows `brand/README.md` exactly. Design direction lives in `site/DESIGN.md` ("The idea", "The home") and the research in `site/RESEARCH.md`.

## Promised to other sessions (not started)

1. `grade candidate;` must make `settleable` false (today `src/rule.rs` `settleable()` is rights clean and grade not display, so candidate still settles). Changes the rule JSON and hash of any candidate rule; `$LAYOFFS` is `reference` and unaffected. Tell the Tickerz frontier lane before it merges. Fix the `docs/rules.md` grade row in the same PR.
2. `--emit ts` header: say "Solana feed" only when the rule has `settle on`; name the rule file relative to the repo, not the path it was given.
3. Grammar: accept `lands about 1 day after` (singular). And a `read` option that refuses a document whose row count equals a stated limit (a saturated Socrata `$limit` read), so both counters return an error.

## Next three steps

1. Confirm #49 is merged and look at https://typeshi.tickerz.com at 1280 and 390 wide against `site/DESIGN.md`.
2. Do promised item 1 (candidate grade) as its own PR: `src/rule.rs` `settleable`, a test in `tests/rule.rs`, `docs/rules.md`, regenerate `rules/` with the commands in `docs/rules.md` (Regenerating), `npm run wasm` in `site/`.
3. Do promised items 2 and 3 in one PR with tests, then `cargo test`, `npm run wasm`, and `npm test`, `npm run build`, `npm run e2e` in `site/`.

Rules that bite: commit messages start with `gm`, `wagmi` or `it's so over`; no em dashes or exclamation marks in prose; generated files are regenerated, never hand edited (AGENTS.md lists them); the site build fails if the committed wasm no longer matches the compiler.
