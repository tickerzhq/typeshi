# Counting rules: `no_cap`

no cap: the number, no lies. A `no_cap` block is one counting rule, written once. typeshi
compiles it to every place the rule has to be the same:

| target | command | what it is |
|---|---|---|
| the hash | `typeshi rule r.shi --emit hash` | sha256 of the canonical JSON: what a Solana feed holds and every signed report names |
| the rule as data | `typeshi rule r.shi --emit json` | `tickerz-rule/1` canonical JSON, byte for byte what tickerz.com serves |
| the rule in words | `typeshi rule r.shi` | plain English for an auditor or a venue's rulebook, every sentence generated from what the counter does |
| the counter | `typeshi rule r.shi --emit ts` | a TypeScript module with no imports: the site reads with it, the public recount runs it |
| the recount | `typeshi count r.shi source.csv` | the compiler runs the rule itself: a second counter, written apart from the TypeScript one |
| the contract | `typeshi rule r.shi --emit anchor` | an Anchor 1.2 program that settles a market on the feed, only on a final print, only while the feed's rule hash is this one |
| the signature | `typeshi sign r.shi` | an ML-DSA-65 (post-quantum) signature over every file above; `typeshi verify` checks it ([Signing](#signing)) |

So the rule, the code, the recount and the contract cannot drift apart: they are one file. And
where the author's own sentence states a fact the code also decides, [SHI009](checks/SHI009.md)
refuses a mismatch at compile time.

The first rule written this way is the live `$LAYOFFS` rule, in [`rules/layoffs.shi`](../rules/layoffs.shi).
Its JSON and hash are byte for byte the ones tickerz.com serves
(`366fbd01...429018f`), and its counter reproduces every published week from the Labor
Department's own file (`tests/rule.rs`, `tests/rules/count.test.mts`).

## A whole rule

```text
no_cap LAYOFFS {
    version 1 from "2026-10-07";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "People filing a first claim ... Not seasonally adjusted. The week ends Saturday.";
    unit "claim" "claims";
    decimals 0;
    grade reference;

    source "US Department of Labor, ETA 539 weekly claims file, state rows" {
        page "https://oui.doleta.gov/unemploy/claims.asp";
        terms "US government work, public domain.";
    }

    rights clean {
        terms_page "https://www.dol.gov/general/aboutdol/copyright";
        clause "Materials created by the federal government are generally part of the public domain ...";
        read_on "2026-10-07";
    }

    read csv "https://oui.doleta.gov/unemploy/csv/ar539.csv" {
        one_row_per "state" = st;
        period week ending saturday = rptdate;
        value "initial claims" = c3;
    }

    sum over 53 "jurisdictions";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;

    close {
        lands about 10 days after "the states' file";
        open until all 53 in;
        never lands => void;
        corrections append;
    }

    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
}
```

## Statements

Every statement ends with `;` or a `{ ... }` block. Each is said once. All are required except
`settle`.

| statement | means | in the JSON |
|---|---|---|
| `version N from "YYYY-MM-DD";` | the rule's version, and the day it applies from. A changed rule is a new version, never an edit | `version` |
| `rulebook "...";` | the rulebook it is published under | `rulebook` |
| `counts "...";` | what the number counts, in the author's words. SHI009 checks the facts in it the code also decides | `counts` |
| `unit "one" "many";` | the unit, singular then plural | `unit` (plural) |
| `decimals N;` | decimals of the scaled integer a print carries (at most 12) | `decimals` |
| `grade reference\|candidate\|display;` | how far a market may lean on it; display is never settled | `grade` |
| `source "name" { page "..."; terms "..."; }` | where a reader checks the source, and its terms | `source` |
| `rights clean\|consent_needed\|blocked { terms_page; clause; read_on; }` | the source's terms, quoted word for word, and the day read. Rights are quoted, never assumed | `rights` |
| `read csv "url" { one_row_per "label" = col; period ... = col; value "label" = col; }` | the file and its columns, found by header name, any case, never by position | `query` |
| `period week ending <day> = col;` / `period day = col;` / `period month = col;` | the period column and cadence. A week is keyed by the day it ends on; a row keyed by any other day is not a week | `cadence`, `query.rows` |
| `sum over N "group";` | the number is the sum of the value over N members | `aggregation`, `precision` |
| `not seasonally_adjusted;` / `seasonally_adjusted;` | whether the figure is adjusted | `precision` |
| `no rounding;` | the sum is not rounded beyond the decimals | `precision` |
| `still_filling N;` | the newest N closed periods are left out as still filling in | `trailing_partial` |
| `close { lands about N days after "who"; open until all N in; never lands => void; corrections append; }` | when the data lands, when a period is complete, what happens if it never lands, how corrections work | `revision_policy` |
| `settle on solana "<oracle program>" when final;` | a market settles on the oracle's feed for this ticker, on a final or corrected print. Refused (SHI009) when rights or grade say no market may | `settleable` is computed: rights clean and grade not display |

## What the counter does

The TypeScript counter and `typeshi count` do the same thing, and CI runs both on the same file:

1. Find the three columns by header name. A file without them is refused, never read as zero.
2. Read each row: the period (the first 10 characters, a real `YYYY-MM-DD` day: `2025-02-29` is
   skipped, never rolled over to March 1; a monthly rule reads only rows keyed on the 1st), the member (upper-cased) and the value. A value that is
   not a plain decimal number (`2048`, `-4.5`, `1e3`) is skipped.
3. One figure per member per period. The same member twice with the same figure counts once;
   with two different figures, the period is unreadable and is not counted.
4. A period counts only with exactly `all N` members in, and only once it is over. A day or a week
   is keyed by its last day and is over once today is past it; a month is keyed by its first day
   and is over once today is on or after the first of the next month.
5. The number is the sum, as the scaled integer a print carries (`floor(sum * 10^decimals + 0.5)`).
   Each value is held as an exact integer at 10^-18 (rounded half away from zero past the 18th
   decimal) and summed exactly, so the total does not depend on the order of the rows and both
   counters give the same digits. A total too big for the signed 64-bit integer a print carries
   is not counted by either.
6. The newest `still_filling` periods are left out.

## The settlement program

`--emit anchor` writes a program with two instructions. `open_market(id, period_start, strike)`
opens a market on one period (it refuses a `period_start` that is not the start of a period under
the rule). `settle()` reads the Tickerz oracle's feed for the ticker, an account at the feed's
program address and owned by the oracle program, and settles only when:

- the feed's rule hash, version, decimals and cadence are this rule's;
- the feed is settleable grade;
- the newest print for the period is final or corrected, not provisional.

So a market written against rule version 1 never settles on version 2: the rule a contract was
written against is the rule it settles on. The program's own tests build feed bytes and check all
three refusals.

## Regenerating

Generated files are never edited by hand; `cargo test` fails when one is stale:

```sh
cargo build
T=target/debug/typeshi
$T rule rules/layoffs.shi --emit text > rules/layoffs/RULE.md
$T rule rules/layoffs.shi --emit json > rules/layoffs/rule.json
$T rule rules/layoffs.shi --emit ts > rules/layoffs/count.ts
$T rule rules/layoffs.shi --emit anchor > examples/trenches/programs/layoffs_settle/src/lib.rs
$T rule rules/layoffs.shi --emit manifest > examples/trenches/programs/layoffs_settle/Cargo.toml
```

## The code hash

The rule hash is the hash of the words, in the tickerz-rule/1 form the oracle already publishes,
so it does not name the columns the counter reads: `= st` and `= state_code` give the same rule
hash. `typeshi rule r.shi --emit code-hash` is the sha256 of `--emit bindings`, a canonical JSON that
names the rule hash, the file, the row, period and value columns, `all N`, the week's end day,
the decimals and `still_filling`. Change any of them and the code hash moves. The TypeScript counter
exports it as `CODE_HASH`, RULE.md prints it and the settlement program carries it. Putting the
bindings into the published hash itself is a new rule version, and goes through the verifier.

## Signing

Hashes say which rule; a signature says who published these exact files. `typeshi sign` signs a **bundle**: the
sha256 of every file the rule compiles to (`rule.json`, `RULE.md`, `count.ts`, the settlement program and its
`Cargo.toml`), the `.shi` source, the rule hash and the code hash, as canonical JSON (`--emit bundle` prints it).

```sh
TYPESHI_MLDSA_SEED=<base64 of 32 bytes> typeshi sign rules/layoffs.shi > layoffs.signed.json
typeshi verify rules/layoffs.shi layoffs.signed.json --key <sha256 of the public key, hex>
```

The signature is ML-DSA-65 ([FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), NIST security category 3), the
scheme the Tickerz Oracle co-signs its reports with:

- the key is made from a 32-byte seed (FIPS 204 `ML-DSA.KeyGen_internal`), so a seed is the whole secret;
- the signed bytes are `typeshi-bundle-v1:` followed by the 32 raw bytes of sha256(bundle JSON), with the empty
  context. The Oracle signs `tickerz-report-v1:` and its report hash the same way, so neither signature can stand in
  for the other;
- the envelope carries `scheme`, `public_key` and `signature` in base64, as the Oracle's `signature_pq` does, plus
  `key_fingerprint`, the sha256 of the public key a reader pins with `--key`.

Signing is deterministic (FIPS 204 allows it, and a verifier cannot tell), so the compiler needs no random number
source. `tests/pq.rs` verifies a signature made by @noble/post-quantum 0.7.1, the library the Oracle uses, and checks
that the same seed makes the same key in both. The Rust side is RustCrypto's `ml-dsa` 0.1.0; neither library has an
independent audit yet, which is why the Oracle keeps Ed25519 beside it and a reader should too where both exist.

`verify` fails when the signature is bad, when `--key` is given and the signer is not one of them, or when the files
it covers are not what the rule compiles to now. Without `--key` it says who signed, not that you should trust them.

The hashes stay sha256. Grover's algorithm only halves a hash's security margin, leaving about 128 bits against a
quantum computer; Shor's algorithm breaks the elliptic-curve signatures, which NIST IR 8547 (final, 2026-10-27)
deprecates after 2030 and disallows after 2035.

## Not yet

- Sources other than one CSV file: JSON APIs (BLS, Socrata), several files summed, a chain's own
  records. `$JOBS` and `$CPI` need a JSON read and a `change` and `percent change` transform.
- Transforms other than none, and aggregations other than a sum over a fixed set.
- Verifying the publisher's Ed25519 signature on the report inside the settlement program; it
  trusts the oracle program's account, which only the publisher can write.
- A publisher key for typeshi releases. `typeshi sign` needs a seed held as a secret where releases are built; until
  one exists, bundles are signed by whoever publishes a rule (the Tickerz Oracle's key lives in its own deploy).
- The playground and the tour: they run the compiler as WebAssembly, which checks `no_cap` blocks
  but has no page for the other targets yet.
