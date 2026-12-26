# AGENTS.md

Read [docs/DIRECTION.md](docs/DIRECTION.md) first. tock is a language AI invents, changes and teaches to other AI. The compiler below is its working ground, and money and counting are its first uses.

tock compiles .shi sources into Anchor Rust, counters and agent policies. The Rust CLI exports Lean proofs of daily row counts. The site uses the compiler as WebAssembly and builds its routes from site/web/*.shi.

## Commands

The crate (Rust 1.85 or later; no Anchor or Solana CLI needed):

```
cargo build
cargo test
cargo fmt --all --check
cargo clippy --all-targets -- -D warnings
cargo run -- check examples/trenches            # tock's own checks, writes nothing
cargo run -- build examples/trenches --emit-only  # regenerate the committed example .rs
```

The site (Node 22 or later), from `site/`:

```
npm ci
npm run dev         # writes the tokens, syncs content, then next dev on port 3000
npm run typecheck
npm test            # design tokens, the scale check, contrast in every theme
npm run build       # prebuild writes the tokens and runs scripts/sync.mjs
npm run e2e         # Playwright, desktop and phone; serves the last build with next start on port 3100
npm run tokens      # site/tokens/*.json to src/app/tokens.css and src/lib/tokens.ts
npm run icons       # redraw the tab icon and the VS Code icon from the tokens
npm run brand       # the brand kit: favicon.ico, apple icon, manifest icons and public/brand/kit
npm run wasm        # rebuild the browser compiler, then sync
```

`npm run e2e` needs `npm run build` first and a Chromium (`npx playwright install chromium`, or point `PW_CHROMIUM` at one). `npm run wasm` needs `rustup target add wasm32-unknown-unknown` and `wasm-bindgen-cli` at the version in `site/wasm/Cargo.lock`.

## What CI checks on a pull request

`.github/workflows/ci.yml`, on every PR to main and every push to main:

- `fmt, clippy, test`: `cargo fmt --all --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked`, then `node --experimental-strip-types tests/rules/count.test.mts` (the generated TypeScript counter on the real file).
- `lean row replay`: generate a proof with the native CLI, check it in Lean 4.36.0 (the version in `lean-toolchain`) and verify a changed report fails, then `scripts/lean-check.sh` checks every committed `.lean` file with no warnings and the job fails if `replays/checks.json` differs.
- `open-model learners (grading only)`: `node --test bench/test/gpu.test.mjs` in bubblewrap: the frozen GPU protocol, the box, and the committed CPU run graded again. No model runs.
- `blood counter (pre-alpha)`: installs Blood 0.0.22 from its release, checked against the archive's SHA-256, then `TOCK_BLOOD=... cargo test --locked --test blood`: the Blood counter tock writes against `tock count` on every committed rule and fixture.
- `msrv (1.85)`: `cargo check --locked --all-targets` on Rust 1.85, so no newer language or library features.
- `anchor (1.2)`: `cargo check --locked --manifest-path examples/trenches/Cargo.toml`, so the Rust tock writes for every example compiles against the real Anchor 1.2 crates, then the tests of the settlement program a `no_cap` rule writes and of `paper_rules` on its golden tables. A new macro belongs in an example.
- `site (wasm, build, e2e)`: `cargo test --locked --manifest-path site/wasm/Cargo.toml`, then in `site/`: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e`.

Every cargo step uses `--locked`, so commit `Cargo.lock` (and `site/wasm/Cargo.lock`) with any dependency change.

## Release and deploy

- `release.yml` runs on a pushed tag `v*`. The tag must equal `version` in `Cargo.toml` (v0.1.0 today) or the build fails. It builds binaries for Linux x86_64, macOS (Apple silicon and Intel) and Windows x86_64 and publishes a GitHub release with SHA256 checksums. Nothing publishes to crates.io.
- The site deploys on Vercel with root directory `site`: static pages, no server code. Vercel has no Rust toolchain, which is why the wasm build is committed.

## Generated files: regenerate, never hand edit

- `replays/*.lean`: written by `scripts/replays.sh`; `replays/checks.json` by `scripts/lean-check.sh`. Tests fail when either is stale.
- `examples/**/src/lib.rs`: written from the `lib.shi` beside it by `cargo run -- build examples/trenches --emit-only`. A test fails when one is stale.
- `rules/<name>/` (`RULE.md`, `rule.json`, `count.ts`, and `blood/` for every rule but a BLS series) and `examples/trenches/programs/<ticker>_settle/`: written from `rules/<name>.shi` by `tock rule --emit ...` (the commands are in `docs/rules.md`, Regenerating). A test fails when one is stale. `tests/fixtures/rules/` holds the source file and the published record as read on 2026-12-07: refresh them together, never by hand.
- `examples/vintage/*/` and `examples/trenches/programs/jobs_*_settle/`: written from `examples/vintage/*.shi` by `scripts/vintage-example.sh`. `examples/vintage/releases/` holds two BLS answers as read on the day in the file name. `tests/vintage.rs` fails when one is stale.
- `tests/fixtures/paper/` and `lean/PaperTables.lean`: written by `node --experimental-strip-types scripts/paper-golden.mts <tickerz checkout>` from tickerz's `src/lib/paper/rules.ts` and `engine/paper-rules.json`; `source.json` names the commit. `cargo test --manifest-path examples/trenches/Cargo.toml -p paper_rules` (its `tests/golden.rs`, CI's anchor job) runs `paper_rules.shi` on the CSVs; `tests/paper.rs` fails when its constants or rules leave `paper-rules.json` or the Lean tables and the CSVs differ (docs/rules.md, The paper record's rules).
- `rules/hours70/Intent.lean` and `rules/hours70/receipt.json`: written by `tock intent rules/hours70.intent --write` (needs Lean); `proposals/ledger.json` by `tock evolve proposals --write`. `tests/intent.rs` fails when one is stale, and CI's lean job reruns the first and last with `--locked` (docs/intent.md).
- `bench/teach/ledger.json`: written by `node bench/teach/loop.mjs regrade --write` from the raw answers in `bench/teach/runs/`, which are records of model runs and never edited. The files hashed in `bench/teach/protocol.json` are frozen: a new task set or rule is a new protocol, not an edit. CI's lean job regrades with the compiler `bench/teach/compiler.sh` builds from its pinned commit (`TYPESHI_BIN`), since a later one refuses two of the frozen files.
- `bench/solve/results.json`: written by `node bench/solve/run.mjs regrade --write` from the raw answers in `bench/solve/runs/`, which are records of model runs and never edited. The files hashed in `bench/solve/protocol.json` change only with an entry in `amendments.json`. CI regrades it.
- `bench/gpu/runs/`: raw answers of open models, never edited; `results.json` beside them by `node bench/gpu/run.mjs grade cpu --write`. The files hashed in `bench/gpu/protocol.json` are frozen before the first GPU run (bench/gpu/README.md). The Bedrock run beside them (`bedrock-pilot/`, `bedrock-full/`) is frozen by `bench/gpu/bedrock.json`; its `results.json` by `node bench/gpu/bedrock.mjs grade full bench/gpu/runs/bedrock-full` (bench/gpu/BEDROCK.md).
- `bench/result/holes.json`: written by `node bench/result/holes.mjs --write`. `bench/result/result.json` is the rule of the training on a program's own result: after a full run has started, a change to it is a new protocol. Answers of a run are never edited; `results.json` beside them by `node bench/result/grade.mjs <folder> --write`.
- `site/public/tock.wasm` and `site/src/wasm/`: written by `npm run wasm`. When the compiler changes, rebuild and commit them with `site/src/generated/`, or the site keeps running the old compiler.
- `site/src/generated/content.json`: written by `scripts/sync.mjs` before every dev and build. The build fails if the committed wasm no longer produces the committed example `.rs`, or if the editor grammar and the compiler disagree on the banned moves.
- `site/src/app/tokens.css` and `site/src/lib/tokens.ts`: from `site/tokens/*.json` via `npm run tokens`. `npm test` fails on a color, size or space set by hand in a stylesheet.
- `site/src/app/favicon.ico`, `site/src/app/apple-icon.png`, `site/public/icons/` and `site/public/brand/kit/`: from `brand/mark.svg` and `brand/brand.tokens.json` via `npm run brand` in `site/`. `npm test` fails when one is stale, when the kit's colors leave the tokens, or when `brand/mark.svg` is no longer the tab icon's `fn`.
- `brand/preview.txt` and the brand pictures: drawn from real `tock check` output on `tests/fixtures/rug.shi`. If a message changes, `cargo test` fails until you run `cargo build --release && node brand/make.mjs` (needs `npm install` and Playwright's Chromium in `brand/`).

## Gotchas

- A new banned move goes in `BANNED` in `src/transpile.rs`, the banned-move pattern in `editors/vscode/syntaxes/tock.tmLanguage.json` and the README. A new keyword or macro goes in the transpiler, `tests/transpile.rs`, the grammar and the README tables. `cargo test` checks the grammar against the compiler.
- `tests/fixtures/rustc` holds real rustc output from Anchor 1.2. If its test says the fixture is out of date, it has to be regenerated with Anchor, not edited.
- Each tour lesson in `site/tour/NN-name/` is test data: the build fails if `start.shi` already passes or `solution.shi` does not.
- `site/DESIGN.md` explains the look; change it in the same PR as the look.
- Commit messages start with `gm`, `wagmi` or `it's so over` (`hooks/commit-msg` enforces it once copied into `.git/hooks/`). No em dashes, no exclamation marks.
- `rustfmt.toml` sets `max_width = 120`.
- Security problems are reported privately as `SECURITY.md` says, never in a public issue.
