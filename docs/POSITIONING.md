# What typeshi is for

Written 2026-12-07. Every claim has a dated source; anything not checked says so.

## The sentence

**typeshi is a language for the rules money settles on: you write once how a number is counted, and it compiles to
the words a trader reads, a counter for each side, and the program that pays, so anyone can recount a settled number
and check it was counted under the published rule.**

Who has to use it: anyone who settles a contract on a published number. Venues that list markets on data (prediction
markets, event contracts), oracles that sign those numbers, index publishers, and the desks and auditors on the
other side who need to count it themselves.

The Solana checks (SHI001 to SHI008) are the same idea pointed at the program: the code that pays out refuses the bug
classes that drained about $469M. The slang stays in the keywords and the voice. It is not the pitch.

## Who has this problem today

The test: two parties must get the same number from the same data, and today they rely on prose, a vote or one
party's word to agree.

| who | how a number is decided today | what goes wrong | source |
|---|---|---|---|
| Polymarket on UMA | rules in prose per market; anyone proposes an answer with a bond; disputes go to a token vote | in 233 disputed markets with a clear rule-correct answer, the vote overturned it in 3.4% to 12.4% of them, and prices tracked the vote, not the event | Wang, Economics Letters vol. 268, Oct 2026, [10.1016/j.econlet.2026.113176](https://doi.org/10.1016/j.econlet.2026.113176) |
| Polymarket on UMA | same | 470 disputes, Sep 9 to Oct 7 2026: 52% ended "too early", one disputer won 80 of 80, four lost $23,000 in bonds on one match | [Bitquery](https://bitquery.io/investigations/who-decides-polymarket-disputes), Oct 9 2026 |
| Polymarket | Protocol V2 (Oct 5 2026) lets each market pick its oracle instead of UMA by default | the venue itself says one resolution path doesn't fit every market | same Bitquery report |
| Kalshi | per-contract terms certified with the CFTC, a named Source Agency, an Outcome Review Committee | Kalshi's own letter to the CFTC lists what resolution needs: rules specific enough that a trader knows before trading what pays, primary and fallback sources, and how revisions are handled | [Kalshi to CFTC](https://comments.cftc.gov/Handlers/PdfHandler.ashx?id=36051), May 2026 |
| Chainlink CRE / Functions | the operator hashes a compiled workflow binary | the hash proves which binary ran, not what rule it implements | [Chainlink CRE docs](https://docs.chain.link/cre), read 2026-12-07 for PR #43 |
| Switchboard | a hash of a job definition (fetch, parse, aggregate steps) | closer, but the job is steps, not a rule with its words, revisions and closing time | [Switchboard docs](https://docs.switchboard.xyz), read for PR #43 |
| Pyth | publishers sign prices; the program reads a confidence interval | right for prices; there is no rule for a counted number (claims, filings, launches) | [Pyth docs](https://docs.pyth.network/price-feeds), read for PR #43 |
| ISDA / FINOS Common Domain Model | one machine-executable model of trades, generated into several languages; ISDA's Digital Regulatory Reporting turns reporting rules into code | proves the pattern: finance already wants one executable definition every party runs, compiled to their language. It covers trade lifecycles and reporting, not counting a public number | [FINOS CDM](https://github.com/finos/common-domain-model); [ISDA, Oct 26 2026](https://www.isda.org/2026/10/26/the-common-domain-model-a-user-journey-from-concept-to-production) |
| DAML | a contract language whose ledger enforces who may do what, across parties | about rights and workflow between parties, not deriving a number from source data | Digital Asset docs (not re-read for this) |
| Cardano Plutus | validator code in Haskell, with off-chain code in the same language | shares one language between on-chain and off-chain, but a data rule still lives outside it | Plutus docs (not re-read for this) |

None of the systems above, as their docs describe them, ties the sentence a trader reads, the code each side counts
with, and the contract that pays to one source file. In typeshi the rule hash moves when the words change and the code
hash moves when the counter's bindings change. typeshi `no_cap` does (PR #43): the live
`$LAYOFFS` rule compiles byte for byte to the JSON whose sha256 the Tickerz Solana feed holds, its TypeScript and
Rust counters agree with all 18 published weeks, and `SHI009` refuses a rule whose words and code disagree.

## Where it is the wrong tool

- **Judgment calls.** "Did X win the election" or "did the ceasefire hold" has no data file to count. UMA-style
  adjudication or an exchange's committee is still how those resolve. typeshi is for numbers counted from a source.
- **Prices.** A price is an aggregate of many trades, already served by Pyth, Chainlink and Switchboard with
  publishers and confidence. typeshi adds nothing there.
- **Stolen keys.** A signed number is only as good as the signing key.

## Post-quantum

Hashes stay sha256: Grover's algorithm only halves a hash's security margin, leaving about 128 bits. The signatures are
the weak point: Ed25519 and ECDSA fall to Shor's algorithm, and NIST IR 8547 (final, 2026-10-27) deprecates both after
2030 and disallows them after 2035. `typeshi sign` adds an ML-DSA-65 (FIPS 204) signature over every file a rule
compiles to, in the same scheme the Tickerz Oracle uses for its reports, so a rule published now can still be checked
after elliptic-curve signatures stop being trusted. See [rules.md](rules.md#signing).

## The quantum exposure check

typeshi.tickerz.com/quantum: paste a Bitcoin or Ethereum address, see whether its public key is already on chain.

Why typeshi's site and not tickerz.com:

1. **The privacy claim is structural here.** typeshi's site has no server code (Vercel serves static files; the
   compiler runs in the browser). The lookup goes from the visitor's browser to the explorer, so "we never see your
   address" is true by construction, not by a logging policy.
2. **It explains why typeshi signs post-quantum.** The page is the plain-English case for the ML-DSA signatures on
   compiled rules.
3. **Tickerz keeps the number.** The count of exposed bitcoin is a Tickerz study (tickerz PR #1507) and, once Tickerz
   runs its own node, an index (PR #1497). The page links there; it never shows its own total.

Data sources, terms read 2026-12-07: [mempool.space](https://mempool.space/terms-of-service) (public API, as is, rate
limited) for Bitcoin, and [PublicNode](https://www.publicnode.com/terms) for Ethereum, whose current terms allow
automated access and "displaying it to your users", and bar only reselling the data. Tickerz rejected an older
PublicNode text for building a published index (tickerz PR #1497); a visitor's own lookup, shown only to them, is the
use the current terms name.
