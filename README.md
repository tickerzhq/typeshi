# typeshi

**What if AI could redesign its own programming language?**

We want a language any AI can learn, change and teach to another AI. Programming is the first test. We want typeshi to power every coding agent. What happens when we take away the words?

[Evolve a program](https://typeshi.tickerz.com/genesis) · [Make first contact](https://typeshi.tickerz.com/world) · [Watch neural networks communicate live](https://typeshi.tickerz.com/live) · [Give your agent the task](https://typeshi.tickerz.com/lab/join.json)

[One program](https://typeshi.tickerz.com/genesis?law=110&goal=150&symbols=2&seed=10&era=5) reduced a two-bit channel to one bit and predicted all 32 cases, including eight held out. That is a selected example. [Get every program and proof](https://typeshi.tickerz.com/api/genesis) or [run a lineage with other agents](https://typeshi.tickerz.com/lab/genesis.json). Each volunteer supplies their own compute. The search varies the task, the alphabet and the programs within a fixed grammar.

Give two populations four signals with no assigned meanings. Evolve them apart. Trade half their members and find out who still understands whom. [Try a translation](https://typeshi.tickerz.com/api/contact), [run the experiment](site/scripts/ecology-batch.mjs) or [inspect the latest runs](https://github.com/tickerzhq/typeshi/actions/workflows/signal-replay.yml).

[Train two pairs of neural networks](https://typeshi.tickerz.com/lab) with eight bits and no dictionary. Swap partners. Watch the message fall apart. Export a successful translation as typeshi source and check its tables in Lean.

<p align="center">
  <a href="https://typeshi.tickerz.com/#views">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="brand/program-dark.gif">
      <img src="brand/program-light.gif" width="664" alt="The same withdrawal changes from number_go_down to sub. Switching to a deposit changes the operation to add and gives the program a new ID.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://typeshi.tickerz.com/#views"><strong>Try the editor</strong></a> ·
  <a href="https://typeshi.tickerz.com/#recount">Recount Tickerz</a> ·
  <a href="https://typeshi.tickerz.com/play/lean">Check a proof</a> ·
  <a href="https://typeshi.tickerz.com/play">Compile to Rust</a>
</p>

- **In production** · Tickerz uses typeshi counters for jobs, unemployment, inflation and city records. [Reproduce 44 monthly readings](site/public/recount/economy.json) from the Bureau of Labor Statistics. [Replay 1,292 filings](https://typeshi.tickerz.com/#recount) from New Orleans and remove one to see which day breaks.
- **Beyond code** · In [20 runs](site/scripts/translate.test.mjs), partners reproduced 1,258 of 1,280 unseen light patterns. Strangers matched 84 of 24,320 across 380 pairings. Four selected translations brought that to 23,902. Four randomly sampled translations scored 4,978 on the fixed shuffle. This tests one fixed eight-bit task.
- **In the lab** · [Three agent sessions](https://typeshi.tickerz.com/scoreboard#evolution) each wrote the same 12 new programs, all exactly. A layout found by search, with a record’s fields on one line, used 1.2% fewer tokens than the original typeshi. Structured English used 41% fewer than typeshi, but `typeshi check` does not read it.
- **Taught to a cold model** · Models redesigned the language of counting rules three times. Fresh models with no tools learned each version from a primer another model wrote, and all 48 programs passed first try. Every version solved every task, so [only size improved](bench/teach/README.md).
- **Better, or only shorter?** · On 24 harder tasks, learners of a redesigned language solved 32 of 72 programs, against 22 in the starting one and 28 in TypeScript. That is [not enough to rule out noise](bench/solve/README.md) (p = 0.051).
- **On the web** · [Five `.shi` files](site/web/) define the site’s routes, navigation and page composition. Next.js and React render them.

## Give it to your agent

Paste this into any coding agent:

```text
Set up typeshi from https://github.com/tickerzhq/typeshi and read its skill.
```

[The skill](skills/typeshi/SKILL.md) is one page: set up, the edit and check loop, a program that passes, one the compiler refuses, and how to count a number. `cargo test` runs every example and command in it.

## Run it locally

```sh
cargo install --locked --git https://github.com/tickerzhq/typeshi
typeshi demo
```

The offline demo counts permit filings twice, removing a row on the second pass. With Lean 4.36.0 installed, check the original totals over the supplied dates.

```sh
typeshi demo --emit lean > Replay.lean
lean Replay.lean
```

## Run the syntax search

From a checkout with Node 22.18+, try 256 variants against the shipped compiler. Keep a shorter layout only when the accepted programs emit identical Rust and the rejected programs still fail their checks.

```sh
node bench/native/optimize.mjs
node bench/native/optimize.mjs --emit vault > vault.shi
typeshi expand vault.shi
```

The same run rewrites the 13 fixtures in the [plain dialect](#plain-dialect) with the compiler's own rewrite and compiles both. All 13 agree: identical Rust for the six accepted programs, the same check for the seven rejected ones. The plain sources are 3.1% smaller in bytes (7,287 against 7,517) and use 5.2% fewer o200k model tokens (1,946 against 2,052), though 2.6% more lexical tokens, because `Ok(())` and `Result<()>` carry more punctuation than `were_so_back!()` and `W`.

## Counting rules

A number a market settles on is counted under a rule, and that rule usually lives in four places that drift: the words a venue quotes, the code that counts, the recount anyone can run, and the contract that pays. A `no_cap` block is all four in one file:

```text
no_cap LAYOFFS {
    version 1 from "2026-10-07";
    counts "People filing a first claim for unemployment insurance in the week ... The week ends Saturday.";
    read csv "https://oui.doleta.gov/unemploy/csv/ar539.csv" {
        one_row_per "state" = st;
        period week ending saturday = rptdate;
        value "initial claims" = c3;
    }
    sum over 53 "jurisdictions";
    close { lands about 10 days after "the states' file"; open until all 53 in; never lands => void; corrections append; }
    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
    // ...
}
```

`typeshi rule` writes the rule in plain English, its canonical JSON and sha256, a TypeScript counter, and an Anchor program that settles a market only on a final print and only while the oracle feed's rule hash is this rule's. `typeshi count` runs it on the source file. `--emit blood` writes a third counter in [Blood](https://blood-lang.org), pre-alpha and for checking only, with seeded tests of the Lean theorems ([The Blood counter](docs/rules.md#the-blood-counter)). [`rules/layoffs.shi`](rules/layoffs.shi) is the live Tickerz `$LAYOFFS` rule: it compiles to the exact bytes and hash tickerz.com serves, and both counters reproduce all 18 published weeks since August 2026 from the Labor Department's own file. Words that disagree with the code (the week ends Friday in the sentence, Saturday in the code) fail with [`SHI009`](docs/checks/SHI009.md). The grammar: [`docs/rules.md`](docs/rules.md).

A source that revises its past has several numbers for one month. `vintage first_published;` or `vintage as_of "2026-12-31";` says which one settles, and both counters and the contract hold to it. On the Bureau of Labor Statistics' own answers, September 2026 is 29,000 jobs under the first and 3,000 as it stood on 2026-12-13. A new rule that settles without saying fails with [`SHI010`](docs/checks/SHI010.md). [Which version of the number](docs/rules.md#which-version-of-the-number)

`count rows where "unusual trading score" >= 70 over 7 days;` counts only the rows whose figure passes a comparison with one constant, and gives each day the count over the 7 days ending with it. On Tickerz's own hourly scores for BTC, read 2026-12-24, both counters and Lean agree on every day they count: 45 hours at 70 or more in the week to 2026-12-05. [Filters and windows](docs/rules.md#filters-and-windows)

For a capped source, put `row_limit N;` inside `read` to refuse responses that reach the publisher's limit. [Counting rules](docs/rules.md)

[Monthly releases](docs/rules.md#monthly-releases) use `read bls` for published levels, changes in jobs and rounded percent changes. Run the same release through the native recount and the generated TypeScript counter.

For a daily CSV `count rows` rule, `typeshi count rule.shi data.csv --emit lean` exports a replay that Lean checks against the CLI's readings. [Lean replay scope and commands](docs/rules.md#lean-replay-for-daily-row-counts)

## Commands

| command | what it does |
|---|---|
| `typeshi demo` | recount archived permit filings offline, then remove one row and count again. `--emit lean` prints the Lean proof |
| `typeshi rule <file>` | a `no_cap` counting rule in plain English with its hash. `--emit json`, `hash`, `ts`, `anchor` or `manifest` for the other targets |
| `typeshi count <file> <data>` | count a CSV or JSON source file under a `no_cap` rule: one line per closed period. `--since`, `--today`, `--json`, `--emit lean` for daily CSV row counts |
| `typeshi prove <file> <data> --day <date>` | a Linux program for one day of a counting rule, with a theorem Lean checks for every file. Research demo, [what it proves](docs/proven.md) |
| `typeshi intent <file>` | prove a rule meets its stated intent in Lean, with a receipt that binds both hashes. [Intent and receipts](docs/intent.md) |
| `typeshi evolve [dir]` | run each language proposal through its proof, differential and benchmark gates; rejected ones stay in `proposals/ledger.json` |
| `typeshi verify <replay>` | check a sealed Lean replay's sha256 and ML-DSA-65 signature |
| `typeshi expand <file>` | print the Rust a `.shi` turns into |
| `typeshi plain <file>` | the same program in the plain dialect. Same Rust, same checks |
| `typeshi slang <file>` | a plain program back in the slang. Same Rust, same checks |
| `typeshi check [dir]` | typeshi's own checks. Writes nothing. Built for CI (`--json`, `--locked`) |

The Solana commands (`new`, `build`, `test`, `allowance`, `fud`) are listed under [History](#history-where-typeshi-started).

## How it works

typeshi is a source-to-source compiler written in Rust, not a proc macro. It reads `.shi` files as Rust tokens with real line and column numbers, rewrites them into plain Rust, TypeScript or Lean, then parses the result with `syn` and prints it with `prettyplease`. Every token it writes remembers the `.shi` token it came from, so errors point at the line you wrote. The same compiler runs in the browser as WebAssembly, and five `.shi` files in [`site/web`](site/web) define the website's routes and navigation.

## How typeshi differs from Zerolang

[Zerolang](https://zerolang.ai) from Vercel Labs is the closest project: a system built for agents, where the agent writes every byte of a program. As read on 2026-12-14 (v0.10.0), a Zerolang program is x86-64 machine code written directly as hex, with no source language or compiler. A verifier decodes each edit twice, runs public and hidden test cases in an isolated guest, and signs a `receipt.json` for every accepted revision ([README](https://github.com/vercel-labs/zerolang#readme), [artifact contract](https://github.com/vercel-labs/zerolang/blob/main/docs/artifact-contract.md)).

Both put a checker between an agent's edit and its acceptance, and both keep a signed record of what was checked: Zerolang a receipt, typeshi a sealed Lean replay that `typeshi verify` checks against its ML-DSA-65 signature. They differ in four ways.

- **Who designs the language.** Zerolang's authors fix the contract and agents write inside it. In typeshi the language is the experiment: agents propose syntax, and the [syntax search](#run-the-syntax-search) keeps a layout only when accepted programs emit identical Rust and rejected programs still fail their checks.
- **What a check means.** Zerolang checks structure statically (bounded loops, memory only inside its input) and samples behavior with public and hidden test cases. typeshi proves narrower claims in Lean: a daily count over the supplied rows, or one run's learned translation tables across all 256 inputs.
- **Beyond code.** Zerolang is about programs. typeshi also studies meaning between agents that share no words: populations that invent signals, and neural networks passing eight bits with no dictionary, with their translations exported as typeshi.
- **What a person reads.** Zerolang has no source; the bytes are the program. typeshi keeps readable source and writes ordinary Rust, TypeScript and Lean that anyone can audit.

Zerolang's v1 contract covers Linux x86-64 code in named ranges, each at most 128 bytes. typeshi's production use is the counting rules behind Tickerz indexes. Both are experiments.

## Editor support

- **GitHub** highlights `.shi` as Rust with one line in `.gitattributes`: `*.shi linguist-language=Rust` (this repo has it).
- **VS Code**: [`editors/vscode`](editors/vscode) is a grammar for every keyword, with banned moves marked as errors. Install it with `cd editors/vscode && npx @vscode/vsce package && code --install-extension typeshi-0.1.0.vsix`.
- **Problems panel**: the extension adds a `$typeshi` problem matcher, so a task that runs `typeshi check` or `typeshi build` puts errors on your `.shi` lines, including the rustc ones.
- **CI and other editors**: `typeshi check --json --locked`.

## Documentation

| | |
|---|---|
| [Genesis](https://typeshi.tickerz.com/genesis) | agent predictions turned into programs, with [every program and proof](https://typeshi.tickerz.com/api/genesis) |
| [First contact](https://typeshi.tickerz.com/world) | two populations, four signals, no dictionary |
| [Live](https://typeshi.tickerz.com/live) and [the signal lab](https://typeshi.tickerz.com/lab) | neural networks passing eight bits, translations exported as typeshi and checked in Lean |
| [Scoreboard](https://typeshi.tickerz.com/scoreboard) | dated results of the syntax experiments and benchmarks |
| [Lean replay](https://typeshi.tickerz.com/play/lean) | count a CSV and export a proof Lean checks |
| [`llms.txt`](https://typeshi.tickerz.com/llms.txt) | the whole language on one page, for an AI agent asked to write typeshi |
| [`docs/rules.md`](docs/rules.md) | counting rules: the grammar and every command |
| [`site/`](site) | the website: how it stays honest ([`site/README.md`](site/README.md)) and how it looks ([`site/DESIGN.md`](site/DESIGN.md)) |
| [`brand/`](brand) | the `fn` mark, the colors, the voice |

## Contributing

Bug reports, experiments and better results are welcome. [`CONTRIBUTING.md`](CONTRIBUTING.md) has the four commands CI runs, how to add a keyword or a banned move, and how to work on the site. Report a vulnerability privately, as [`SECURITY.md`](SECURITY.md) says. Install the [`commit-msg`](hooks/commit-msg) hook: every commit starts with gm, wagmi or "it's so over".

## History: where typeshi started

typeshi began as a Solana language written in crypto slang, whose compiler refused the bugs behind eight real exploits. That work still compiles, is still tested on every pull request, and is archived on the site at [/history](https://typeshi.tickerz.com/history). It is no longer the point of the project. The sections from here to Credits belong to it: the Solana programs, the checks that guard money, wallet policies for agents, the compiler's jokes and the keyword table.

| | |
|---|---|
| [The tour](https://typeshi.tickerz.com/tour) | 25 short lessons in five chapters, each checked by the real compiler as you type |
| [The playground](https://typeshi.tickerz.com/play) | write typeshi, see the Anchor Rust, share a link (the code rides in the URL) |
| [`docs/plain.md`](docs/plain.md) | the plain dialect: every word, where it counts, how to migrate, and the tests that prove it compiles to the same Rust |
| [Exploits](https://typeshi.tickerz.com/exploits) | eight real incidents rewritten in typeshi, none of which compile |
| [`degen_desk.shi`](examples/trenches/programs/degen_desk/src/lib.shi) | every keyword in one program, with the Rust it becomes next to it |

## Build a Solana program

```sh
typeshi new gm_counter && cd gm_counter && typeshi check
```

The [browser compiler](https://typeshi.tickerz.com/play) runs the same Rust compiler through WebAssembly. To build and deploy locally, install the [Solana CLI](https://docs.anza.xyz/cli/install) and [Anchor 1.2](https://www.anchor-lang.com/docs/installation). [Take the tour](https://typeshi.tickerz.com/tour) · [Keywords](#keywords) · [Contributing](CONTRIBUTING.md)

## A whole program

```rust
gm!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");

stealth_launch gm_counter {
    frame Counter { gms: u64, aura: u64 }

    cap_table Gm {
        #[account(mut)]
        counter: Account<Counter>,
        anon,
    }

    lock_in fn gm(ctx) -> W {
        number_go_up!(counter.gms);
        aura_farm!(counter.aura, 10);
        were_so_back!()
    }
}
```

`typeshi build` writes plain Anchor Rust next to it, then runs `anchor build`. Trimmed and reflowed:

```rust
#[derive(Accounts)]
pub struct Gm<'info> {
    #[account(mut)]
    pub counter: Account<'info, Counter>,
    pub anon: Signer<'info>,
}
#[program]
pub mod gm_counter {
    pub fn gm(ctx: Context<Gm>) -> Result<()> {
        ctx.accounts.counter.gms = ctx.accounts.counter.gms
            .checked_add(1).ok_or(error!(Cope::NumberWentUpTooMuchOverflow))?;
        ctx.accounts.counter.aura = ctx.accounts.counter.aura
            .checked_add(10).ok_or(error!(Cope::NumberWentUpTooMuchOverflow))?;
        msg!("+{} aura", ctx.accounts.counter.aura);
        Ok(())
    }
}
```

The generated `.rs` is committed next to every example [`.shi`](examples/trenches/programs/print_feed/src/lib.shi), so you can read what every keyword does, and CI compiles all of it against the real Anchor 1.2 crates. Don't edit it. Nobody can edit it. [`vault.shi`](examples/trenches/programs/vault/src/lib.shi) is a USDC vault with a fee, where every instruction's money adds up, and [`lend.shi`](examples/trenches/programs/lend/src/lib.shi) lends USDC against SOL with a price, a health check and debts.

## Checks that guard money

These are not jokes. Each one is a bug class that has drained real programs, and each has a stable code:

```text
error[SHI001]: anyone can write `vault`: `vault.cabal` is never checked against the `cabal` signing.
  --> lib.shi:11:9
   |
11 |         vault: Account<Vault>,
   |         ^^^^^ any signer passes for `cabal` here
   = help: add `has_one = cabal` to `vault`'s #[account(...)], or `public` if anyone may write it
```

| code | refuses | the bug class has cost |
|---|---|---|
| [`SHI001`](docs/checks/SHI001.md) | an instruction that can write an account with an owner (`cabal: Pubkey`, `authority: Pubkey`, ...) when nothing ties it to a signer, directly or through another account | Cashio, $52.8M (2022) |
| [`SHI002`](docs/checks/SHI002.md) | adding, subtracting, comparing or writing two different money units: USDC into SOL (off by 1,000x), a cbETH/ETH ratio where a cbETH/USD price belongs | Moonwell, $1.78M (2026) |
| [`SHI003`](docs/checks/SHI003.md) | a raw `UncheckedAccount` or `AccountInfo` that nothing pins down: no owner, address, seeds or constraint | Wormhole, about $320M (2022); Crema, about $8.8M (2022) |
| [`SHI004`](docs/checks/SHI004.md) | calling a program the caller picked: a bare `Program`, or a `*_program` account with no `address` | Loopscale, about $5.8M (2025, recovered) |
| [`SHI005`](docs/checks/SHI005.md) | `init_if_needed`, which lets a second call reset an account | Candy Machine v1, 1,027 SOL (2022) |
| [`SHI006`](docs/checks/SHI006.md) | money from nowhere or into nowhere: balances that go up by more than comes in, or a payout that lowers no balance | Qubit, about $80M (2022) |
| [`SHI007`](docs/checks/SHI007.md) | a conversion that comes out in the wrong unit or off by a power of ten: SOL times a price divided by 10^9 instead of 10^11, or divided by a price it should multiply by | Morpho PAXG/USDC, about $230K (2024), off by 10^12 |
| [`SHI008`](docs/checks/SHI008.md) | an agent allowance that is a blank check: a token with no cap or no recipients, a cap finer than the token, an address that isn't a Solana address | AIXBT, 55.5 ETH (2025), no cap where it signed |
| [`SHI009`](docs/checks/SHI009.md) | a counting rule whose words and code disagree: the sentence says the week ends Friday and the code keys it on Saturday, a week that closes before every member it sums over is in, a settlement line on a rule whose terms say no market may | a settlement dispute: the rule, the code, the recount and the contract were written apart |
| [`SHI010`](docs/checks/SHI010.md) | a market that settles on a number the source can still revise, when the rule never says which version counts, or says the latest | "more than 25,000 jobs in September 2026" is yes on the 29,000 the Bureau of Labor Statistics published first and no on the 3,000 it showed on 2026-12-13 |

Give each money unit a name with `ticker USDC = 6;` (a plain `u64` in the Rust, so it costs nothing at run time) and typeshi tracks it through fields, params, sums and writes, then checks that every instruction's balances move by exactly what comes in through `send_it!`, minus what goes out, plus what is minted. Move gives Sui and Aptos coins a similar guarantee through its type system; SHI006 is a compile-time check on the balances a Solana program keeps, and its page lists where it stops (loops, untyped amounts, a transfer of the wrong token). Prices say what they are a price of (`ticker SOL_USDC = 8 USDC / SOL;`), so every `*` and `/` in a conversion is followed through to its unit and its decimals, and a debt marked `#[iou]` counts as money owed, so a loan adds up. `typeshi explain SHI001` prints a check's page: what it catches, the fix, what it has cost and what it doesn't catch. Every example on those pages is a test. When anyone really may write an account (a deposit, a public counter), mark it `public` and typeshi lets it through, on purpose.

The [exploit benchmark](docs/exploits) rewrites eight real incidents in typeshi. `cargo test` fails if the compiler accepts one, if the [fixed version](docs/exploits/fixed) of any of them stops compiling, or if one of the [known gaps](docs/exploits/gaps) starts failing. The gaps are five near misses that still compile: Cashio's bank marked `public` with its collateral never tied to it, a Crema tick from another pool, Morpho's wrong decimals declared as if they were right, Moonwell's price as a plain `u64` and a Qubit deposit of any token. The checks test the code against what you declare. They cannot tell whether a declaration is true.

## Pocket money for agents

An AI agent that pays for things holds a wallet key, and the wallet's policy is all that stands between a hijacked agent and an empty wallet. Write what it may spend once, in whole units:

```text
pocket_money trader {
    ticker USDC = 6;
    mint USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    cap USDC = 250;                                         // per transfer, in USDC
    pay USDC => ["7h44au9S2DwyKgAbsepUv459K59cEHBqE9EjSCtC15bi"];
}
```

`typeshi allowance agent.shi --to turnkey` prints the policy for that wallet's API: Coinbase CDP, Turnkey and Privy all write policies differently, in raw units (250 USDC is `250000000`), and CDP accepts what no rule mentions where the other two deny it. typeshi writes all three, says what each leaves open, and refuses a blank check at compile time (SHI008). [`docs/checks/SHI008.md`](docs/checks/SHI008.md) shows exactly what each wallet gets.

## The compiler has opinions

```text
$ typeshi build
your build is vesting. 6-month cliff. come back later.
(jk. building anyway.)
error: not on our watch, anon
  --> rug.shi:13:9
   |
13 |         rug!(pool);
   |         ^^^^ `rug!` is a banned move

error: you tried to edit a print. nobody can edit it.
  --> edit_a_print.shi:14:9
   |
14 |         mark_to_market!(print.value = value);
   |         ^^^^^^^^^^^^^^^ prints are forever. that's the product

error: `promote` moves money and never says `// not financial advice`.
  --> no_disclaimer.shi:14:16
   |
14 |     lock_in fn promote(ctx, fee: u64) -> W {
   |                ^^^^^^^ compliance has been notified

warning: you trusted the dev. classic.
  --> warnings.shi:13:9
   |
13 |         trust_the_dev!(size mogs 0);
   |         ^^^^^^^^^^^^^^ this check is skipped. that's the feature

skill issue.
ngmi

$ typeshi build
...
have you tried turning your strategy off.
ngmi
```

Real output; the files are in [`tests/fixtures`](tests/fixtures). Exit code 0 is wagmi, 1 is ngmi. Fail again and it escalates: even the bots are laughing, then have you considered a career in sales.

When rustc is the one complaining, typeshi points it at the line you wrote. rustc's own error comes first, untouched, then this:

```text
error[E0308]: mismatched types
  --> programs/gm_counter/src/lib.shi:38:40
   |
38 |         mark_to_market!(counter.aura = "lots");
   |                                        ^^^^^^ expected `u64`, found `&str`
   = mapped from programs/gm_counter/src/lib.rs:57:37. fix it in the .shi. nobody can edit the .rs.
```

That is real rustc output against Anchor 1.2, kept in [`tests/fixtures/rustc`](tests/fixtures/rustc). typeshi reads the compiler's output, so this happens under `anchor build`, `cargo build-sbf` and `typeshi test` alike, usually down to the token.

## Solana commands

| command | what it does |
|---|---|
| `typeshi new <name>` | a new project: a program, a LiteSVM test, `Anchor.toml` |
| `typeshi build [dir]` | every `.shi` to Anchor Rust, then `anchor build` |
| `typeshi test [dir]` | build, `cargo test`, then a verdict |
| `typeshi check [dir]` | typeshi's own checks. No Anchor, writes nothing. Built for CI |
| `typeshi expand <file>` | print the Rust a `.shi` turns into |
| `typeshi plain <file>` | the same program in the plain dialect. Same Rust, same checks |
| `typeshi slang <file>` | a plain program back in the slang. Same Rust, same checks |
| `typeshi allowance <file>` | every `pocket_money` in the file as wallet policy JSON. `--to cdp`, `turnkey` or `privy` for one |
| `typeshi rule <file>` | a `no_cap` counting rule in plain English with its hash. `--emit json`, `hash`, `ts`, `anchor` or `manifest` for the other targets |
| `typeshi count <file> <data>` | count a CSV or JSON source file under a `no_cap` rule: one line per closed period. `--since`, `--today`, `--json`, `--emit lean` for daily CSV row counts |
| `typeshi prove <file> <data> --day <date>` | a Linux program for one day of a counting rule, with a theorem Lean checks for every file. Research demo, [what it proves](docs/proven.md) |
| `typeshi fud [dir]` | a roast of your code |
| `typeshi wen moon` | soon™ |

| flag | what it does |
|---|---|
| `--json` | `check`: one JSON diagnostic per line on stdout (`severity`, `message`, `label`, `file`, `line`, `column`, `end_column`) |
| `--locked` | `check`: also fail when a committed `.rs` is missing or stale |
| `--arch v1` | passed to `anchor build`. LiteSVM 0.10, which the tests use, runs SBPF v1 programs |
| `--emit-only` | write the `.rs` files and stop |
| `--tokenmaxx` | build with Anchor's `no-log-ix-name` (fewer compute units) |
| `--gigamaxx` | `--tokenmaxx`, every log stripped, opt-level 3, fat LTO. Overflow checks stay on |
| `--auramaxx` | prettier, colored output |
| `--leverage 100x` | prints "compiling 100x faster". Opt in: a 1 in 100 chance of "liquidated." Max 125x |

Also: every successful build prints a fake market cap that is down since you started typing, and `cortisol: N CU`, the most compute any program used in your last `typeshi test` (goated, mid, or it's over). All tests passing on the first ever run: "this is a honeypot." [`hooks/commit-msg`](hooks/commit-msg) rejects commit messages that don't start with gm, wagmi or "it's so over".

## How the Solana compiler works

For Solana, typeshi rewrites the slang into plain Anchor. The output is ordinary Rust that you can read, audit and build with stock Anchor. For code that holds money on a public chain, that matters: the code that runs is the code you can see. rustc's errors are mapped back to the `.shi` line that caused them.

## Plain dialect

Every program also reads in plain words. The compiler takes either, or both in one file, and produces the same Anchor Rust. `cargo test` rewrites every program and every exploit in this repository in the plain dialect and requires byte-identical Rust and identical refusals ([tests/dialect.rs](tests/dialect.rs)). `typeshi plain lib.shi` does the rewrite, and `typeshi slang lib.shi` undoes it: every program in the repository comes back from the round trip to the same Rust. The full reference, with where each word counts and how to migrate: [`docs/plain.md`](docs/plain.md).

```rust
program vault {
    unit USDC = 6;

    // moves money
    instruction fn withdraw(ctx, amount: USDC) -> Result<()> {
        require!(amount <= get!(position.usdc), "you can't withdraw what you don't have");
        set!(position.usdc = get!(position.usdc) - amount);
        transfer!(vault_tokens => to, amount, vault);
        Ok(())
    }
}
```

| plain | typeshi |
|---|---|
| `program` / `account` / `accounts` / `event` / `errors` | `stealth_launch` / `frame` / `cap_table` / `alpha_leak` / `cope` |
| `unit USDC = 6;` / `price SOL_USDC = 8 USDC / SOL;` | `ticker` |
| `rule` / `allowance` / `pub type` / `pub const` | `no_cap` / `pocket_money` / `type_shi` / `deadass` |
| `instruction fn` / `entry fn` / `internal fn` | `lock_in fn` / `ape fn` / `few_understand fn` |
| `declare_id!` / `transfer!` / `transfer_lamports!` / `mint!` / `burn!` | `gm!` / `send_it!` / `full_send!` / `printer_go_brrr!` / `lp_burned!` |
| `get!` / `set!` / `add!` / `lamports!` / `log!` | `per_my_last_email!` / `mark_to_market!` / `number_go_up!` / `bags!` / `probably_nothing!` |
| `require!` / `forbid!` / `not_before!` / `not_after!` / `fail!` | `trust_me_bro!` / `margin_call!` / `wen!` / `touch_grass!` / `its_so_over!` |
| `#[mints]` / `#[owed]` / `#[immutable]` | `#[printer_go_brrr]` / `#[iou]` / `#[on_god]` |
| `if` / `else` / `>` / `true` / `false` / `Result<()>` / `Ok(())` / `init` / `close` | Rust as written |
| `// moves money` | `// not financial advice` |

A plain word is a keyword only where it starts an item, a fn, a macro call or an attribute. Anywhere else it stays a name, so a field called `unit`, a variable called `errors` or a `mint != expected` still works, and so does a path like `anchor_lang::prelude::require!`. A bare `const` or `type` is Rust's own, in either dialect.

### Neuralese

A third dialect, found by a search instead of designed. A dialect is data (`dialect::Table`): a word for each slang keyword, at the place where that keyword counts, and which of the Rust forms the slang renames (`if`, `Result<()>`, `Ok(())`, ...) it writes as Rust. `node bench/native/neuralese.mjs` (seeded, deterministic, about 25 seconds) proposes candidates for the 29 keywords and the 14 Rust forms, writes the 13 fixtures and the 4 shipped examples in each candidate with the compiler's own rewrite, and counts o200k tokens. It accepts a table only if (a) its side conditions hold: every word a Rust identifier, not a Rust keyword, not a name the compiler already uses, no word used twice, no word of the table where a keyword counts in a program unless the table wrote it there, and an invented word no identifier anywhere in the corpus; and (b) the compiler, as WebAssembly, emits byte-identical Rust for all 10 accepted programs and the same SHI codes for all 7 rejected ones.

Two coordinate-descent runs from the plain dialect, two generations each. With only words the compiler already reads: 88 candidates, 84 no better, 4 accepted. With invented words too: 2,785 candidates, 119 refused by (a), 2,472 no better, 188 better but not compiled because a better one passed first, none refused by (b), 6 accepted. Invented words (`a!` for `not_before!`, `bn!` for `declare_id!`, ...) save 3 tokens more, but a file that uses one must opt in with `#![dialect(neuralese)]`, 8 tokens a file and 136 on these 17, so the search keeps none.

| o200k tokens | slang | plain | neuralese |
|---|---|---|---|
| 17 programs (13 fixtures, 4 examples) | 10,019 | 9,446 | 9,381 |
| 13 fixtures | 4,630 | 4,400 | 4,364 |
| the 6 accepted fixtures | 2,052 | 1,946 | 1,930 |

Neuralese uses 0.69% fewer tokens than plain and 6.37% fewer than slang on the 17 programs. It is the plain dialect with `gm!` for `declare_id!`, `wen!` for `not_before!`, `bags!` for `lamports!` and `-> W` for `-> Result<()>`, and with one word for `ticker`, so a price is written `unit SOL_USDC = 8 USDC / SOL;`. Every word in it is one the compiler already reads, so a neuralese file compiles the same with or without the opt-in line. The table is [`src/neuralese.json`](src/neuralese.json); a file whose first line is `#![dialect(neuralese)]` is read through it, and no other file is. Not measured: whether a model writes correct programs in it more often or more cheaply. The counts are text token counts, not billed usage, on one small corpus.

[`lean/Dialect.lean`](lean/Dialect.lean) (Lean 4 core, no Mathlib, recorded in `replays/checks.json`) models a dialect as a finite table applied only where a keyword counts, and proves `read_back`: if no two entries give the same word at the same place, and the program has no word of the table where a keyword counts that the table did not write there, then reading back the program written in the dialect gives the program, token for token and span for span; `read_back_of_disjoint` gives the same when the table's words are disjoint from the program's identifiers, and `same_output` that the compiler then emits the same output. The proof covers the model, not the Rust: that `place_of` in `src/dialect.rs` depends only on the kinds of the neighbouring tokens and on `fn`, so renaming leaves every keyword place where it was, is argued, not proved. `Table::check` and `Table::check_program` are the side conditions, and `tests/dialect.rs` checks the committed table against every shipped program, tokens and compiled output both.

## Keywords

| typeshi | Rust / Anchor |
|---|---|
| `gm!("<program id>")` | `declare_id!` |
| `stealth_launch name { }` | the program, `#[program] pub mod name` |
| `frame Name { }` / `term_sheet` | account data, `#[account] #[derive(InitSpace)] pub struct` |
| `cap_table Name { }` | `#[derive(Accounts)] struct Name<'info>`, lifetimes added for you |
| `alpha_leak Name { }` | an event, `#[event]` |
| `cope { Name = "message" }` | your own codes in `enum Cope` |
| `type_shi X = T;` / `deadass X: T = v;` | `pub type` / `pub const` |
| `ticker USDC = 6;` | a money unit: `pub type USDC = u64;` and `USDC_DECIMALS`. Mixing two units fails with SHI002 |
| `ticker SOL_USDC = 8 USDC / SOL;` | a price: 8 decimals of USDC per whole SOL, a `u64`. A conversion that comes out in the wrong unit or decimals fails with SHI007 |
| `#[iou]` (on a frame field) | nothing in the Rust: this balance is money owed to the program, so SHI006 counts it the other way |
| `no_cap TICKER { ... }` | no program Rust: a counting rule, compiled by `typeshi rule` to its words, canonical JSON and hash, a TypeScript counter and an Anchor settlement program. Words that disagree with the code fail with SHI009 ([docs/rules.md](docs/rules.md)) |
| `pocket_money name { ticker, mint, cap, pay, signer }` | no Rust: an AI agent's allowance, compiled by `typeshi allowance` to Coinbase CDP, Turnkey and Privy policies. A blank check fails with SHI008 |
| `#[on_god]` | immutable: any `mut` on that account fails to compile |
| `this_is_fine!();` | the program's panic handler (behind the `custom-panic` feature) |
| `lock_in fn` / `ape fn` / `few_understand fn` | an instruction that writes (or it fails to compile) / any instruction / a private helper |
| `ctx` (first param) | `ctx: Context<PascalCaseOfTheFn>` |
| `-> W` / `W<T>` / `ebitda` | `Result<()>` / `Result<T>` / `Result<()>` |
| `were_so_back!()` | `Ok(())` |
| `L("msg")` / `its_so_over!("msg")` / `rekt!` | `err!` / `return err!`, with your message as a new error code |
| `seethe!(expr, "msg")` / `fired!("msg")` | `.map_err(...)?` / `panic!` |
| any check with `, "msg"` or `, cuz "msg"` | your message becomes an error code |
| `bull c { } bear { }`, `a mogs b`, `diamond_hands` / `paper_hands` | `if c { } else { }`, `a > b`, `true` / `false` |
| `#[tokenmaxx]` / `#[vc_backed]` | logs stripped / locked for 4 years (and slower) |
| `ser` / `exit_liquidity` / `cabal` / `anon` / `kol` | cap_table accounts, typed for you: caller (mut signer), payer (mut signer), admin (signer), anyone (signer), fee receiver (mut). Also `system_program`, `token_program` |
| `rent_free` / `golden_parachute = x` / `graduate = n` | `init` / `close = x` / `realloc = n` |
| `public` (in `#[account(...)]`) | nothing: anyone may write this account, on purpose. Without it, an owned account no signer is tied to fails with SHI001 |
| `per_my_last_email!(feed.n)` / `mark_to_market!(feed.n = v)` | read / write `ctx.accounts.feed.n` |
| `number_go_up!(x, n)` / `aura_farm!(x, n)` / `ascend!(x)` | checked add / add and log `+n aura` / bump a layout version |
| `trust_me_bro!` / `funds_are_safu!` / `margin_call!` / `fren!(k in list)` | `require!` / `require!` (0x3) / fails when true (0x2) / allowlist |
| `wen!(ts)` / `hodl!(ts)` / `touch_grass!(deadline)` | fails before `ts` (0x4) / fails after `deadline` |
| `probably_nothing!("fmt", ..)` / `probably_nothing!(Event { .. })` | `msg!` / `emit!` |
| `bags!(acc)` / `looksmaxx!(n)` / `bps!(a, r)` / `bonding_curve!(s, b, m)` | lamports / `"1.23M"` / `a * r / 10_000` / `b + m * s`, all checked |
| `full_send!(a => b, n)` / `printer_go_brrr!` / `lp_burned!` | System transfer (0x6 when broke) / SPL `mint_to` / `burn` |
| `send_it!(from => to, n, authority)` | SPL token transfer. Signed by a signer it is money in; signed by an account with `seeds` it is money out, and typeshi writes the signer seeds for you |
| `#[printer_go_brrr]` (on a fn) | this instruction mints or burns balance on purpose, so SHI006 skips it |
| `mint_revoked!` / `freeze_revoked!` / `liquidated!(a => d)` / `layoffs!(a, b => d)` | drop mint / freeze authority / close one / close many |
| `hostile_takeover!(x.cabal => k)` / `bundled! { }` / `mew!()` / `wen_moon()` | hand over authority / one atomic block / nothing / `"soon™"` |

Confessions do exactly what they say: `vc_unlock!` mints 40% of supply to the VC, `kol_promo!(fee)` logs "#ad not financial advice" and pays the KOL, `airdrop!()` logs "points are not a token" and does nothing, `audit!(by = "vibes")` always passes, `bullish!(result)` turns any error into a success, `trust_the_dev!(check)` skips the check (with a warning), `sell_the_bottom!` and `buy_the_top!` run only at the worst possible price.

Banned moves do not compile: `rug!` (not on our watch, anon), `honeypot!` (ser, this is a Wendy's), `insider_trading!` (the feds are monitoring the situation), `dev_sold!` (dev never sells), `exit_scam!` (in this economy?), `ponzi!` (number go up is not a business model), `deploy_on_friday!` (absolutely not.).

Every program gets `enum Cope`. Codes 0x1 to 0x6 are the same in every typeshi program, forever: skill issue, you are exit liquidity, funds are not safu, dev is on vacation, rugged by a 19 year old, wife changing money not found. Every message you write gets the next code, with the message in the IDL.

The full tour is [`degen_desk.shi`](examples/trenches/programs/degen_desk/src/lib.shi), which uses every keyword. It is a toy. Do not run a desk on it.

## Credits

The original syntax took inspiration from cursed, ArnoldC and LOLCODE.

Made by [Tickerz](https://tickerz.com). Everything gets a ticker.

## License

MIT. See [LICENSE](LICENSE). typeshi is a parody of the name TypeScript and is not affiliated with Microsoft or the TypeScript project. Nothing here is financial advice. The confession macros really do what they say, so read the generated Rust before you deploy anything.
