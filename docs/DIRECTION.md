# What tock is, and where it is going

Read this first. It was written on 2026-12-25, the day typeshi was renamed tock.

## The idea

**tock is a language that AI invents, changes and teaches to other AI.** It does not have to look like
anything a person would write, and it does not have to contain words. Programs are the first test, because
a program either runs correctly or it does not, so nobody has to take a model's word for what it meant.

The name comes from the clock. A clock can make the same sound over and over, and people hear "tick, tock".
[Listeners given identical sounds perceive some of them as different](https://pubmed.ncbi.nlm.nih.gov/12807411/).
The meaning is in whoever is listening. That is the question here: what do two minds need to share before a
signal means something?

## The loop

1. One model invents or changes the language.
2. Another model, which has never seen it, learns it from examples or a short primer.
3. The learner writes programs it was never shown. They are run on data it never saw.
4. A change is kept only when it beats the version before it. Failed changes are kept on file with the reason.

## What is proved so far, and what is not

| Question | Answer on 2026-12-25 | Where |
|---|---|---|
| Can a model learn a language with no words, from examples alone? | Yes, a small one: 46 of 48 new programs, and 0 of 48 when the examples were scrambled | [bench/wordless](../bench/wordless/README.md) |
| Can it learn a wordless language with grammar: choices, loops, programs inside programs? | Yes: 128 of 128, and 127 of 128 where the inventor also chose what to say. 0 of 64 when the results were scrambled. One model family. A small OpenAI model solved 15 of 192, and two others were too weak to tell | [bench/nested](../bench/nested/README.md) |
| Can the grammar be something other than brackets? | Yes: 126 of 128, in two languages where a mark comes first and says how many parts follow. People have written that way since the 1920s, so it is not a new grammar. Three of the four control learners ran out of time. One model family | [bench/unfenced](../bench/unfenced/README.md) |
| Can it be a grammar people do not already use? | Not yet. With brackets and fixed counts both banned, four inventors still came to ways people have written before. Learners solved 80 of 128, and 23 of the 64 questions that combine forms in a new way, under the bar of 32 | [bench/unknown](../bench/unknown/README.md) |
| Was that the grammar, or too few examples of depth? | Too few, it suggests (2026-12-26). In the same two languages, six nested programs more gave 47 of those 64. Six flat ones gave 25. One language carries most of the gap: in the other, two of the four nested learners ran out of time. One model family | [bench/depth](../bench/depth/README.md) |
| Can an AI invent a grammar that matches no known way, when every way we listed is named and banned? | Not by the rules we set (2026-12-26). All six inventors wove their parts through each other, which was not on our list. A search found that rule already described for an esoteric language. So no learner was asked in that run. One model family | [bench/grammar](../bench/grammar/README.md) |
| Can a woven grammar be learned from examples? | Yes, it suggests (2026-12-26). Eight fresh learners solved 124 of 128 in two of those languages, and 29 of the 32 questions for which no answer without a weave inside a weave was found. With the marks of each program in another order, 4 of 64. The grammar is not new, and learners and inventors are one model family | [bench/woven](../bench/woven/README.md) |
| Can models redesign tock and teach each version on? | Yes, three times. All 48 programs passed. Only size improved | [bench/teach](../bench/teach/README.md) |
| Does a redesigned language make a model better at hard tasks? | Not shown: 32 of 72 against 22, p = 0.051. Plain TypeScript got 28 | [bench/solve](../bench/solve/README.md) |
| Does it hold for other model families? | Not shown. The redesigned language beat the starting one on one open model of three, 444 of 1,200 programs against 204, and changed nothing on the other two. TypeScript solved 687 on that same model | [bench/gpu](../bench/gpu/BEDROCK.md) |
| Does it hold on new tasks? | On that one model, yes: 134 of 384 against 60, on 24 tasks written afterwards, and 253 against 192 when it thinks longer. TypeScript got 200 and 294 | [bench/loop](../bench/loop/README.md) |
| Can a loop with no person in it improve it? | Not shown. Nine rounds with two small open models as designers gave a version level with the one it started from | [bench/loop](../bench/loop/README.md) |
| How does it do against other languages? | On that model it is level with Go, Rust and Ruby within noise, and behind Python and TypeScript | [bench/loop](../bench/loop/README.md) |
| Does a model trained on it do better? | Yes, and it still trails TypeScript. After the same practice in each, one open model went from 532 to 757 of 1,592 new problems in tock, and from 737 to 869 in TypeScript. Twice the practice raised neither score beyond noise and did not close the gap | [bench/train](../bench/train/README.md) |
| Can it be fast? | On programs that model wrote, compiled tock took 0.76 microseconds an input, Rust 0.93, Go 1.11 and TypeScript 1.43, over 14 tasks. Rust was faster on 5 of them | [bench/compiler](../bench/compiler/README.md) |

## The parts

- **The language lab** is the frontier: the wordless programs, the teaching loop, and the experiments at
  [tock.tickerz.com](https://tock.tickerz.com).
- **The compiler** is the working ground. It reads `.shi` files and writes Rust, TypeScript, Solana programs and
  counters in Blood. Its first uses are money and counting, described below. Tickerz uses its counting rules in production.
- **The proof** is how anyone checks the result: Lean checks a count or a stated intent, and a receipt ties the
  program to what was proved.

Counting public numbers is a use of tock, not the point of it. New language work starts from the loop above.

## What comes next

1. The woven grammar again, with a large model from another company. One model family invented it and learned it, so nobody knows whether another can
   ([bench/woven](../bench/woven/README.md)). Its rules have to be set first.
2. The harder tasks with enough learners to settle the 32 against 22, on several model families.
3. Then the gain itself: a language that lets a model solve what it could not solve before.

## Names

The repository is `tickerzhq/tock`, the command is `tock` and the site is tock.tickerz.com. Source files still
end in `.shi`. Old addresses forward. Some signed names, hashes and program addresses still contain `typeshi`,
because changing them would break every proof made under them. Leave those alone.

# The first use: a type system for money

Decided 2026-11-23. Sources are linked inline; anything not checked says so.

## The decision

tock becomes **the type system for money**: a language whose compiler knows three things
about every amount and every account, on every target it compiles to.

1. **Money has owners.** Nothing moves or changes an owned account unless the code ties it
   to someone allowed to. Deny by default; `public` says "anyone, on purpose".
2. **Money has units.** An amount carries its asset and decimals, a price carries its base
   and quote. Adding USDC (6 decimals) to SOL (9), or using a cbETH/ETH ratio where a
   cbETH/USD price belongs, is a compile error.
3. **Money is conserved.** In every instruction, each unit's balances move by exactly what
   comes in, minus what goes out, plus what is minted. A deposit that credits money that never
   arrived, or a payout that lowers no balance, is a compile error. Move gives coins this on
   Sui and Aptos through linear types; tock checks it for the plain integers a Solana
   program keeps its balances in.

The slang stays in the keywords and the voice. The refusals are real, coded (`SHI001`),
explained (`tock explain`), and every explanation's examples are tests.

## Why this, with evidence

- **Owners.** Cashio lost $52.8M (2022-03-23) because accounts were never tied together
  ([CertiK](https://www.certik.com/blog/cashio-app-incident-analysis)); a legacy Raydium
  program lost about $1.34M the same way on 2026-06-10 (researcher report, no official
  post-mortem). Anchor's `has_one` is opt-in. Move makes ownership a type, but only on
  MoveVM: Sui has $343M in DeFi, Solana $4.69B ([DefiLlama](https://defillama.com/chain/solana),
  2026-11-20).
- **Units.** Moonwell's oracle used a cbETH/ETH ratio as a USD price: $1.78M of bad debt,
  2026-02-15, in commits co-authored by an AI model
  ([Moonwell](https://forum.moonwell.fi/t/mip-x43-cbeth-oracle-incident-summary/2068)).
  Cetus lost $223M on Sui to a fixed-point shift
  ([Cyfrin](https://www.cyfrin.io/blog/inside-the-223m-cetus-exploit-root-cause-and-impact-analysis)).
  Off-chain, Citi sent about $900M instead of $7.8M to Revlon's lenders
  ([SDNY](https://www.nysd.uscourts.gov/sites/default/files/2021-02/20cv6539%20Citibank%20Opinion.pdf)).
  No language checked refuses unit or scale mismatches in money, on any chain.
- **Code bugs are most incidents.** In the first half of 2026, code vulnerabilities were 204
  of 344 incidents ([CertiK](https://www.certik.com/certik-report/hack3d/certik-hack3d-h1-2026-report)).
- **AI writes more of this code, and attacks it.** LLMs chose the insecure option in 45% of
  tasks ([Veracode](https://www.veracode.com/blog/genai-code-security-report), 2025-07-30);
  AI agents reproduced 55.8% of post-cutoff exploits in simulation
  ([Anthropic](https://www.anthropic.com/research/smart-contracts), 2025-12-01). A compiler
  that refuses with a code and an exact fix is something an agent can act on.
- **Agents now spend money, and their limits are scattered.** Coinbase's policy engine
  allows what no rule mentions; Turnkey denies it
  ([CDP](https://docs.cdp.coinbase.com/wallets/security-and-policies/policy-engine/overview),
  [Turnkey](https://docs.turnkey.com/features/policies/overview)). Agent losses (AIXBT,
  Bankrbot) were failures of who may spend. Nobody compiles one checked policy to all of them.

## What we are not doing, and why

- **Faster than Rust at run time.** tock compiles to Rust, so it runs at Rust's speed.
  It can be faster to write and to check, and cheaper on-chain (a Pinocchio target).
- **Every target at once.** Multi-target money languages have stayed thin or unused: Solang
  has no asset semantics, Quorlin shows no users, Flint and Obsidian stayed in research.
  A target ships only when its checks are real and tested.
- **Stolen keys.** Most dollars lost since 2024 were keys, laptops and credentials, not code
  (Binance, Bybit, Drift). No compiler stops that, and we won't claim it does.
- **Replacing Pine Script.** TradingView's lock-in is in its Terms, not its language.

## The order

1. **Owners on Solana.** Done: `SHI001`, `public`, `tock explain`, tested pages.
2. **Units.** Done: `ticker USDC = 6;`, and `SHI002` refuses adding, comparing or writing
   two different units. Prices too (2026-11-24): `ticker SOL_USDC = 8 USDC / SOL;`, and
   `SHI007` follows every `*` and `/` to the unit and decimals a conversion comes out in.
3. **The rest of Solana's gaps.** Done (2026-11-24): `SHI003` unchecked raw accounts
   (Wormhole, Crema), `SHI004` program accounts the caller picks (Loopscale), `SHI005`
   `init_if_needed`.
4. **Conservation.** Done (2026-11-24): `SHI006`, with `send_it!` (SPL transfers whose
   signer seeds tock writes) as the way money comes in and goes out, and
   `#[printer_go_brrr]` for an instruction that mints on purpose. Each way through a
   `bull`/`bear` is checked on its own, and the error names the one that doesn't add up.
   `#[iou]` marks money owed, so lending adds up. Next: loops and `match`.
5. **The proof.** Done (2026-11-24): `docs/exploits` holds eight real incidents rewritten in
   tock, about $469M and 1,027 SOL of losses, each refused with the check that would have
   stopped it. `cargo test` and the site build both fail if one ever compiles. Shown at
   [tock.tickerz.com/exploits](https://tock.tickerz.com/exploits).
6. **Agent spending policies.** Started (2026-11-24): `pocket_money` compiles one allowance
   (per-transfer caps in whole units, recipients) to Coinbase CDP, Turnkey and Privy policies,
   and `SHI008` refuses a blank check. Next: rolling limits where a wallet has them (Privy),
   EVM, and Stripe and AP2 mandates.
7. **EVM**, then off-chain Rust and TypeScript, where Tickerz, trading and payments code live.
8. **Counting rules.** Started (2026-12-07): `no_cap` writes one index rule once and compiles
   it to the words and hash a market lists on, a TypeScript counter, the Rust counter behind
   `tock count`, and an Anchor program that settles only on a final print under that hash.
   `SHI009` refuses a rule whose words and code disagree. Proof: `rules/layoffs.shi` compiles
   byte for byte to the live Tickerz rule for $LAYOFFS (hash `366fbd018f16...`), and both
   counters reproduce every published week since 2026-08-01 from the Labor Department's own
   file. Why this is ours: the oracles price feeds use hash a job (Switchboard) or a binary
   (Chainlink CRE) that nobody can read as a rule, and UMA asks a question in prose and votes
   on disputes; none ties the sentence a trader reads to the code that counts and the
   contract that pays. Spec in [rules.md](rules.md). JSON sources landed (2026-12-09): `read json`
   reads Socrata-style row arrays in both counters. Row counts landed the same day (`count rows;`). Next: transforms
   (change, ratios), periods spread over two fields (BLS), then every Tickerz index written in it.

## How it fails, and what we do about it

- **The joke costs trust.** People buying money code want proof. The errors speak plainly,
  every claim has a source, and every check page is a test.
- **The dollars are in keys.** Lead with incident counts and AI-written code, not headline
  losses.
- **Too wide.** Each step above ships on its own and is useful alone.
