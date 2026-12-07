# Check a settled number yourself

A walk through the live `$LAYOFFS` rule: from the Labor Department's own file to the number a market settles on,
without trusting Tickerz, typeshi or anyone's server. Every step runs on your machine. About ten minutes.

You need Rust 1.85 or later, Node 22 or later, and this repository:

```sh
git clone https://github.com/tickerzhq/typeshi && cd typeshi
cargo build --release
T=target/release/typeshi
```

## 1. Read the rule

```sh
$T rule rules/layoffs.shi
```

prints the rule in plain English: what it counts (first claims for unemployment insurance, summed over the 50 states,
DC, Puerto Rico and the Virgin Islands, not seasonally adjusted, weeks ending Saturday), where the data comes from,
the source's terms quoted word for word, when a week closes and how corrections work. Every sentence is generated from
what the counter does, and `SHI009` refuses the file if the author's own words say otherwise.

## 2. Check it is the rule the market uses

```sh
$T rule rules/layoffs.shi --emit hash
# 366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f
```

That is the sha256 of the canonical JSON (`--emit json`). Compare it with the hash tickerz.com serves for the rule
(`https://tickerz.com/api/indices/layoffs/rule`) and with the `rule_hash` in the Tickerz Oracle's Solana feed for
`LAYOFFS`. If they match, this file is the rule the number was counted under. If the rule ever changes, it is a new
version with a new hash, and a market written against version 1 refuses to settle on version 2.

## 3. Count it yourself

Download the states' weekly claims file from the Labor Department, the same file the rule names:

```sh
curl -sSLo ar539.csv https://oui.doleta.gov/unemploy/csv/ar539.csv
$T count rules/layoffs.shi ar539.csv --since 2026-08-01
```

One line per closed week: the week's Saturday and the number. That is typeshi's own counter, in Rust. The rule also
compiles to a second counter, in TypeScript, written apart from the first:

```sh
node --experimental-strip-types -e '
import("./rules/layoffs/count.ts").then(({ count }) => {
  const csv = require("fs").readFileSync("ar539.csv", "utf8");
  for (const [week, v] of count(csv, { since: "2026-08-01" })) console.log(week, v);
});'
```

The two must print the same digits. CI checks both against every week Tickerz has published since 2026-08-01
(`tests/rule.rs`, `tests/rules/count.test.mts`).

## 4. Compare with what was published

Tickerz publishes every print with the day it was timestamped on Bitcoin
(`tests/fixtures/rules/layoffs-prints-from-2026-08-01.csv` is a copy). A week your count matches is a week counted
under the published rule. A week that differs was revised by the Labor Department after it printed; the rule says
corrections append, so the correction is a new print and the first one stays as it was.

## 5. Check the compiled files were signed post-quantum

`typeshi sign` signs a bundle: the sha256 of every file the rule compiles to (the JSON, the words, the TypeScript
counter, the settlement program and its manifest), with ML-DSA-65 (FIPS 204). Given a signed bundle and the
publisher's key fingerprint:

```sh
$T verify rules/layoffs.shi layoffs.signed.json --key <the publisher's key fingerprint>
```

`wagmi` means three things: the signature is valid ML-DSA-65, it was made by that key, and the files it covers are
exactly what this rule compiles to on your machine now. Anything else prints the reason and `ngmi`. ML-DSA is a
post-quantum signature, so this check stays meaningful after elliptic-curve signatures (Ed25519, ECDSA) stop being
trusted. See [rules.md, Signing](rules.md#signing).

## 6. Check the contract pays only under this rule

```sh
$T rule rules/layoffs.shi --emit anchor | diff - examples/trenches/programs/layoffs_settle/src/lib.rs
cargo test --manifest-path examples/trenches/Cargo.toml -p layoffs_settle
```

The settlement program is generated from the same file. It settles a market only when the oracle's feed carries this
rule's hash, version, decimals and cadence, and only on a final or corrected print. Its tests build feed bytes and
check each refusal.

## What this does not prove

- That the Labor Department's file is right. It proves the number was counted from it under the published rule.
- That the publisher's key is safe. Pin the fingerprint the publisher announces, and watch for a rotation.
- Rules other than `$LAYOFFS`. Tickerz's other live rules read JSON APIs (Socrata, BLS) or apply a transform, which
  `no_cap` cannot express yet ([rules.md, Not yet](rules.md#not-yet)).
