# Counting rules: `no_cap`

no cap: the number, no lies. A `no_cap` block is one counting rule, written once. tock
compiles it to every place the rule has to be the same:

| target | command | what it is |
|---|---|---|
| the hash | `tock rule r.shi --emit hash` | sha256 of the canonical JSON: what a Solana feed holds and a signed report names, itself or inside its own rule |
| the rule as data | `tock rule r.shi --emit json` | `tickerz-rule/1` canonical JSON, byte for byte what tickerz.com serves |
| the rule in words | `tock rule r.shi` | plain English for an auditor or a venue's rulebook, every sentence generated from what the counter does |
| the counter | `tock rule r.shi --emit ts` | a TypeScript module with no imports: the site reads with it, the public recount runs it |
| the check in Blood | `tock rule r.shi --emit blood` (and `--emit blood-package`) | a Blood program, a third counter written apart from the other two, with seeded property tests of the Lean theorems. Blood is pre-alpha: [The Blood counter](#the-blood-counter) |
| the recount | `tock count r.shi source.csv` | the compiler runs the rule itself: a second counter, written apart from the TypeScript one. The source is the CSV or JSON file the rule reads |
| the contract | `tock rule r.shi --emit anchor` | an Anchor 1.2 program that settles a market on the feed, only on a final print, only while the feed's rule hash is this one |

So the rule, the code, the recount and the contract cannot drift apart: they are one file. And
where the author's own sentence states a fact the code also decides, [SHI009](checks/SHI009.md)
refuses a mismatch at compile time.

The first rule written this way is the live `$LAYOFFS` rule, in [`rules/layoffs.shi`](../rules/layoffs.shi).
Its JSON and hash are byte for byte the ones tickerz.com serves
(`366fbd01...429018f`), and its counter reproduces every published week from the Labor
Department's own file (`tests/rule.rs`, `tests/rules/count.test.mts`).

## Monthly releases

One BLS public API response can contain several series. Each rule selects one and
specifies how to read it. For example, [jobs.shi](../rules/jobs.shi) uses

```text
read bls "CES0000000001" {
    release empsit;
    transform change_x1000;
}
```

| Rule | Series | Release | Transform | Published unit |
| --- | --- | --- | --- | --- |
| JOBS | CES0000000001 | empsit | change_x1000 | Whole jobs added or lost since last month |
| UNEMP | LNS14000000 | empsit | level | Percent to one decimal |
| CPI | CUSR0000SA0 | cpi | pct_mom_1dp | Monthly percent change to one decimal |
| CORECPI | CUSR0000SA0L1E | cpi | pct_mom_1dp | Monthly percent change to one decimal |

The compiler checks the series, release, source page, units and transform together.
Both counters use consecutive months from the same response for a change.
A missing month breaks that pair. The price transforms use the published index
levels and round halfway values away from zero. Compare the result to the news
release before relying on a rounded change.

```sh
tock rule rules/jobs.shi --emit hash
tock count rules/jobs.shi tests/fixtures/rules/bls-2026-12-13.json --since 2026-01-01 --today 2026-12-13 --json
```

The input is a [Bureau of Labor Statistics public API](https://www.bls.gov/developers/) response.
The output uses the first date of each month and integer values in the rule’s precision.
A recount describes that copy of the source. Later revisions can change the readings, so a new rule a
market settles on names the version it means: [Which version of the number](#which-version-of-the-number).
A feed still needs a signed final report.

## Which version of the number

A publisher revises its past, so one month has several numbers. `vintage` says which one a rule uses:

| statement | the number | final |
|---|---|---|
| `vintage first_published;` | from the first dated copy of the source that counts its period while no copy has shown a newer one that is over | once that copy exists |
| `vintage as_of "YYYY-MM-DD";` | from the copy recorded on that day (UTC), and no other | once the day is over, if a copy was recorded on it |
| `vintage latest;` | from the newest copy there is | never, so [SHI010](checks/SHI010.md) refuses it in a rule a market settles on |

A rule that applies from 2026-12-23 or later and has a `settle on` line must name one of the first two.
Earlier rules keep their text and their hash, and `tock rule` prints a note for them. A new rule with
neither line compiles with a note, and says that no market may settle on it.

The sentence after `counts` has to name the same version, or SHI009 refuses the rule. `first_published` needs
`first published` in it and no word of a revision or the latest. `as_of` needs its day, written the same way,
and no other day.

The vintage is in the rule's JSON (`vintage`) and in `revision_policy`, so it is in the rule hash. A rule
without the line compiles to the same bytes as before.

[`examples/vintage`](../examples/vintage) asks one question of the Bureau of Labor Statistics' own answers,
read on 2026-10-05 and 2026-12-13: were more than 25,000 jobs added in September 2026?

```sh
$ tock count examples/vintage/jobs_first.shi examples/vintage/releases --today 2026-12-23
2026-09-01 29000 recorded 2026-10-05
2026-11-01 -6000 recorded 2026-12-13
$ tock count examples/vintage/jobs_as_of.shi examples/vintage/releases --since 2026-09-01 --today 2026-12-23
2026-09-01 3000 recorded 2026-12-13
2026-10-01 144000 recorded 2026-12-13
2026-11-01 -6000 recorded 2026-12-13
```

Yes under the first rule, no under the second. The first rule leaves October out because neither copy is
from October's own release. It does not pass the revised 144,000 off as the first number, which was 165,000.
`tests/vintage.rs` settles October both ways from the daily proofs that recorded each number.

How the counters enforce it:

- They take dated copies of the source, not one file. `tock count` reads a folder whose file names start
  with the day each copy was recorded (`2026-10-05.json`). The TypeScript `count` takes
  `[{ recorded, text }]`. Its one-file reader is not exported. Two copies with one day, a day that does
  not exist, or a `today` that is a time and not a day, are refused.
- Each copy is counted as if on the day it was recorded, so a period still open that day is not read from it.
- For `as_of`, only the copy recorded on the day is opened, so no other file can change the count or stop it.
  With no copy from that day the count is refused (`no_copy_on_as_of_day`). An older copy would show a number
  the source may have changed since. Every reading names the day of its copy.
- For `first_published`, a copy gives at most one number: the one for the newest closed period it has a row for,
  past the `still_filling` ones.
  If that one can't be counted, because the month before it was never published or a member is missing, the
  copy gives nothing, and the period can still count from a later copy while no newer one is out. If a copy
  drops its newest month for a while, the month before is not taken for new.
- A copy a counter can't read stops the count, and the error names the day it was recorded.
- The settlement program settles on the print that closes the period, the first final one, and passes over
  later corrections, so the answer does not depend on when `settle` runs. The oracle takes no final print for
  a period once a newer one is on the feed, only a correction, so the first correction of a print that was
  still provisional closes its period too. For `as_of` the closing print must also be published after the day
  is over. Each vintage gets a program of its own name and address.

`lean/Vintage.lean` proves the choice for any copies: `as_of` reads only the copy of its day
(`asOf_only_that_day`), and a copy of any other day changes nothing, even one filed late
(`asOf_ignores_others`). Copies recorded later can add a period to the numbers as first published but not
change one (`firstPublished_only_grows`), each comes from a copy whose newest closed period is its own
(`firstPublished_is_newest`), and no period comes back once a newer one has counted (`firstPublished_rises`). It also proves that later prints never change what the program settles on
(`settled_ignores_later`). For a BLS rule `--emit lean` writes the copies the rule reads and checks every
reading and the day it came from (`replays/jobs_first.lean`, `replays/jobs_as_of.lean`).

What the rule cannot know: whether a copy was really recorded on the day it carries, what the source changed
later on the `as_of` day, and whether it revised a number before the first copy was kept. A copy filed late
under an earlier day can change a number as first published. Keep a copy on each release day and on the
`as_of` day, after that day's releases, and timestamp it.
The settlement program has no refund. A market stays open if its period never gets a closing print, or if
that print leaves the feed's last 16 before `settle` runs. It also stays open if a correction closes the period
and the provisional print before it has already left the feed. An `as_of` final print published before the day is
over does not settle, and the oracle takes only a different number after it, so print nothing final before then.
An oracle feed holds one rule hash, so two vintages of one ticker need two feeds.

## Lean replay for daily row counts

The native CLI can export a Lean 4.36.0 proof for a daily `count rows` rule that reads CSV,
uses `decimals 0`, and sets `still_filling 0`. The input may contain up to 512 validly dated rows.
Use a bounded publisher export for a larger series.

```bash
tock count rule.shi data.csv --since 2026-12-01 --today 2026-12-10 --emit lean > Replay.lean
lean Replay.lean
```

Lean checks that the exported normalized dates are sorted, independently groups the dates from
`since` up to `today`, exclusive, and checks the entire result against the CLI's reported readings.
The grouping theorem establishes that the sum of the counts equals the number of input rows.
The artifact records the rule and column-binding hashes and the SHA-256
of the supplied CSV.
Regenerate it from the original inputs to check that those hashes and the normalized dates agree.
The scope begins at the normalized dates and ends at the reported counts. Source completeness,
CSV decoding, the TypeScript emitter and Anchor settlement lie outside this proof.

## Lean replay for sums and monthly series

`--emit lean` also covers a sum over members per period in whole units (`decimals 0`,
`still_filling 0`, up to 2,048 member rows) and the BLS monthly series. For a sum, Lean groups the
rows by period, keeps a period only when all members are present, and checks every sum. For a BLS
series the levels are the published figures in thousandths, and Lean recomputes each reading with
the rule's transform: the figure to one decimal, the change in units, or the percent change to one
decimal, half away from zero. Reading the file, matching members and the day a period ends on stay
outside the proof, as CSV parsing does for row counts.

`replays/` holds the replay of every production counter on its committed source file
(`scripts/replays.sh` writes them; a test fails when one is stale). `scripts/lean-check.sh` checks every
`.lean` file in the repository with the Lean in `lean-toolchain`, fails on any warning, and writes
`replays/checks.json`.

## The seal

Every replay starts with six comment lines: the SHA-256 of every byte after them, the FIPS 204
context `typeshi-lean-replay-v1`, and an ML-DSA-65 public key and signature over the same bytes.
With `TICKERZ_MLDSA_SEED` (base64 of the 32-byte FIPS 204 seed) in the environment, the CLI signs;
without it the key and signature read `none`. Signing is deterministic, so the same replay gets the
same signature wherever it is signed. tickerz.com signs the committed replays with the company key:
`https://tickerz.com/api/typeshi/replays/<name>?as=lean` is the signed file, for october, perm, jobs,
unemp, cpi, corecpi and layoffs.

```bash
curl -s 'https://tickerz.com/api/typeshi/replays/jobs?as=lean' > jobs.lean
tock verify jobs.lean   # the sha256, then the signature, pinned to the Tickerz key c215a5f1...
lean jobs.lean             # the readings themselves
```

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
`vintage` and `settle`.

| statement | means | in the JSON |
|---|---|---|
| `version N from "YYYY-MM-DD";` | the rule's version, and the day it applies from. A changed rule is a new version, never an edit | `version` |
| `rulebook "...";` | the rulebook it is published under | `rulebook` |
| `counts "...";` | what the number counts, in the author's words. SHI009 checks the facts in it the code also decides | `counts` |
| `unit "one" "many";` | the unit, singular then plural | `unit` (plural) |
| `decimals N;` | decimals of the scaled integer a print carries (at most 12) | `decimals` |
| `grade reference\|candidate\|display;` | only reference grade is eligible for settlement. All three grades can be counted | `grade` |
| `source "name" { page "..."; terms "..."; }` | where a reader checks the source, and its terms | `source` |
| `rights clean\|consent_needed\|blocked { terms_page; clause; read_on; }` | the source's terms, quoted word for word, and the day read. Rights are quoted, never assumed | `rights` |
| `read csv "url" { one_row_per "label" = col; period ... = col; value "label" = col; }` | the file and its columns, found by header name, any case, never by position | `query` |
| `read json "url" { rows at "a.b"; one_row_per "label" = field; period ... = field; value "label" = field; }` | a JSON document: the array of row objects at `a.b` (leave `rows at` out when the document is the array), fields found by exact name. A name with a dash or a capital is written as a string | `query` |
| `row_limit N;` inside `read` | optionally refuse a source response that reaches the publisher's row limit | `query.row_limit` when declared |
| `period week ending <day> = col;` / `period day = col;` / `period month = col;` | the period column and cadence. A week is keyed by the day it ends on; a month by its first day. A row keyed by any other day is not a period: a sum skips it, and `count rows` [refuses the file](#counting-rows) | `cadence`, `query.rows` |
| `sum over N "group";` | the number is the sum of the value over N members | `aggregation`, `precision` |
| `count rows;` | instead of `sum over`: the number is how many rows a period has. Each row counts once, a row listed twice counts twice, and the read names only the `period` (no `one_row_per`, no `value`). Needs `decimals 0;` | `aggregation`, `precision` |
| `not seasonally_adjusted;` / `seasonally_adjusted;` | whether the figure is adjusted | `precision` |
| `no rounding;` | the sum is not rounded beyond the decimals | `precision` |
| `still_filling N;` | the newest N closed periods are left out as still filling in | `trailing_partial` |
| `close { lands about N days after "who"; open until all N in; never lands => void; corrections append; }` (use `lands about 1 day after` for one day. A rule that counts rows writes `open until the day is over;`, or the week, or the month) | when the data lands, when a period is complete, what happens if it never lands, how corrections work | `revision_policy` |
| `vintage first_published;` / `vintage as_of "YYYY-MM-DD";` / `vintage latest;` | which version of a number the source revises: [Which version of the number](#which-version-of-the-number). Needed with `settle on` in a rule that applies from 2026-12-23 | `vintage` and `revision_policy` when declared |
| `settle on solana "<oracle program>" when final;` | a market settles on the oracle's feed for this ticker, on a final or corrected print. With a `vintage` it settles on the print that closes the period and never on a later correction. SHI009 refuses this statement unless the rule has clean rights and reference grade | `settleable` is true when rights are clean, grade is reference and the `vintage` is not `latest`. A rule that applies from 2026-12-23 must also name a `vintage` |

## What the counter does

The TypeScript counter and `tock count` do the same thing, and CI runs both on the same file:

When the read declares a `row_limit`, a response at or above it returns `source_row_limit_reached`.
Both counters check the selected JSON array length or the nonempty CSV rows after the header before
filtering by date, checking fields or combining members. This catches a response the publisher may have truncated.

1. Find the three columns by header name. A file without them is refused, never read as zero.
2. Read each row: the period (the first 10 characters, a real `YYYY-MM-DD` day: `2025-02-29` is
   skipped, never rolled over to March 1; a monthly rule reads only rows keyed on the 1st, and a weekly one only rows keyed on the day the week ends. A sum skips a row keyed on another day; a count of rows refuses the file), the member (upper-cased) and the value. A value that is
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

## Reading JSON

`read json` is the same rule over a different file. The rows are the objects in the array at `rows at`
(object keys joined by dots; no line means the document is the array). A row is read like a CSV row, with
these differences, which both counters share:

- Fields are found by exact name. `"filed-on"` and a bare `Borough` are both fine; `borough` is another field.
- A period is a JSON string whose first 10 characters are the day. A member is a string or a whole number.
- A figure is a string holding a plain number (`"1.5"`, `"2e3"`), or a JSON number that is a whole number a
  double holds exactly (up to 2^53 - 1). A JSON number with a fraction (`1.5`) is unreadable, never rounded:
  write the source's figure as a string if it needs a fraction. A row that does not fit is skipped, as a CSV
  cell that is not a number is.
- A repeated key in one object keeps its last value, as `JSON.parse` does.
- A document that is not JSON, has no array at the path, or whose rows never carry the three fields is a
  source that changed shape: nothing is counted, in both counters.

The rule JSON says which format it reads and where (`query.rows` ends `JSON objects in the array at
`data.items``), so the format is part of the hash. The code hash covers the exact field names, the path and
the format.

## Counting rows

An event log (complaints, filings, launches) has no member list and no figure: the number for a day is how many
rows the day has. Write `count rows;` in place of `sum over`, drop `one_row_per` and `value` from the read, and
close with `open until the day is over;`. A period counts once it is over, a row with no real day in the period
field is not a row of this rule, and a row listed twice counts twice, because the rows are the events. Both
counters agree on this, on CSV and on JSON, and a test runs them on the same files.

By week or by month, `count rows;` needs a file whose rows are already keyed by the period: a week by the day it ends
on, a month by its first day. A file of daily dates is not that file. The counters never move a row into its month, and
leaving it out would print a small wrong number, so a row they would count on any other day refuses the whole file with
`source_row_on_another_day`. Rows before `since`, rows with no real day and, under a filter, rows whose figure is not a
plain number are not rows of the count and refuse nothing. For a file of daily dates, write `period day = col;`, with
`over 7 days` for a trailing week.

A sum still skips a row keyed on another day without saying so. Its rows are one figure per member per period, so a file
of daily figures under `period month` gives the figures of the 1st, not of the month.

## Filters and windows

A count of rows can filter on one figure and add up a trailing window. [`rules/hours70.shi`](../rules/hours70.shi)
counts one asset's hourly unusual trading scores at 70 or more, the score a Tickerz event opens at, over the
7 days ending each day:

```text
read json "https://tickerz.com/api/asset/{symbol}" {
    rows at "scores_30d";
    period day = ts;
    value "unusual trading score" = score;
}

count rows where "unusual trading score" >= 70 over 7 days;
```

| part | means |
|---|---|
| `where "label" >= 70` | a row counts only when its figure is at least 70. `>`, `<=`, `<` and `==` work the same way. The label is the read's `value` label. The constant is a plain number (`70`, `-2.5`, `0.5`) and is compared exactly at 10^-18, as both counters hold figures |
| `over 7 days` | each day's number is the count over that day and the 6 before it. A weekly rule writes `over 13 weeks`, a monthly one `over 12 months`. 1 to 3,660 periods |

Both are optional. What the counters do:

1. A row whose figure is not a plain number (a JSON `null`, `abc`, a fraction in a JSON number) is not a row of
   the rule, as a sum skips it.
2. A row that fails the filter still marks its period as read, with nothing added, so a quiet day prints 0. This is PromQL's `x >= 70` with `bool`, not its default, which drops the row.
3. The window is `(d - 7, d]` in days: open on the left, closed on the right, the same as a
   [PromQL range selector](https://prometheus.io/docs/prometheus/latest/querying/basics/#range-vector-selectors)
   (read 2026-12-24). A day in it with no rows adds nothing.
4. A period whose window starts before the first period read, or before `since`, is left out: part of its
   window was never read. On a 30-day file the first 6 days have no number.
5. `still_filling` applies after the window.

The filter and the window are in the rule's words (`aggregation`, `precision`, `query.rows`), so they are in
the rule hash, and in the bindings (`where`, `window`), so they are in the code hash. A rule without them
compiles to the same bytes as before. SHI009 refuses a sentence after `counts` that never says the bar (`70`)
or the window (`7 days`). A filter or a window can't be combined with a `vintage` yet, and `--emit lean` and
`tock prove` refuse them, pointing here.

`lean/WindowCount.lean` proves, for any rows: the window holds exactly `n` periods (`window_length`,
`mem_window`); a filter never adds a row (`filter_le_window`); raising the bar of `>=` or `>` never raises a
count, and for `<=` and `<` never lowers one (`atLeast_antitone`, `moreThan_antitone`, `atMost_monotone`,
`lessThan_monotone`); a longer window never counts less (`window_monotone`); with at most one row per period a
count is at most `n` (`count_le_window`), and with at most `k` at most `k * n` (`count_le_per_period`: 24
hourly readings over 7 days is at most 168). `tests/window.rs`
writes the rows and the readings of the real $HOURS70 file and ten seeded files into the Lean file, and Lean
recomputes every one with `decide`; the test fails when they are stale (`TYPESHI_BLESS=1 cargo test --test
window`, then `scripts/lean-check.sh`). The same test runs the TypeScript counter on every file and a by-hand
count on the real one.

## The Blood counter

`tock rule r.shi --emit blood` writes the counter in [Blood](https://blood-lang.org) 0.0.22, and `--emit blood-package` its `package.blood`. It is a third counter, beside `tock count` (Rust) and the TypeScript one, and it shares no code with either: it has its own CSV reader, its own strict JSON parser, and holds figures exactly at 10^-18 as `std.bigint` integers, since Blood has no i128. It skips the same rows, closes the same periods, floors a window at the first period read and never before `since`, and leaves out the periods still filling in last.

```sh
tock rule rules/hours70.shi --emit blood > count.blood
tock rule rules/hours70.shi --emit blood-package > package.blood
blood run -- asset-btc.json 2026-11-25 2026-12-24   # one line per period: the day and the value times 10^decimals
blood test                                          # the seeded properties below
```

| Blood checks | how |
|---|---|
| the constants | `DECIMALS` and `WINDOW` are refinement types (`u32 where self <= 18`, `u64 where self <= 3660`): `blood check` refuses a value out of range |
| a stricter bar never counts more | a rule with `>=`, `>`, `<=` or `<` gets a seeded test (`atLeast_antitone` and the three others in `lean/WindowCount.lean`): the same random rows under two bars, period by period. `==` has no direction, so it gets none |
| a count is at most the rows in its window | every filtered rule gets a seeded test of `count_le_window`: each period's count against the rows whose day falls in its window |
| the seeded rows close a window | the random rows span the rule's window and twenty more of its days, weeks or months, so the two tests above have counts to compare |
| it agrees with Rust | `tests/blood.rs` runs it against `rule::count` on every committed rule and fixture, the seeded files of `tests/window.rs`, and files written for each branch of the readers (a JSON sum, `count rows` in both formats, row limits, weeks, months, places, still filling). It runs when `TOCK_BLOOD` names a `blood` binary or `blood` is on PATH; CI's blood job installs the pinned release |

Blood is pre-alpha. Its counter is for checking: a market never settles on it, and it is never on tickerz.com's request path, until Blood reaches 1.0. It reads no network and uses none of Blood's crypto, which Blood itself calls unaudited. A BLS series and a rule with a `vintage` have no Blood counter yet, and `--emit blood` says so. Two known edges: a member is upper-cased with Blood's Unicode mapping, which keeps `ß` where Rust writes `SS`, and a CSV field is trimmed of ASCII whitespace only. No committed source has either.

## The settlement program

`--emit anchor` writes a program with two instructions. `open_market(id, period_start, strike)`
opens a market on one period (it refuses a `period_start` that is not the start of a period under
the rule). `settle()` reads the Tickerz oracle's feed for the ticker, an account at the feed's
program address and owned by the oracle program, and settles only when:

- the feed's rule hash, version, decimals and cadence are this rule's;
- the feed is settleable grade;
- the newest print for the period is final or corrected, not provisional. A rule with a `vintage` settles
  on the print that closes the period: the final one, or a correction of one that was still provisional.

So a market written against rule version 1 never settles on version 2: the rule a contract was
written against is the rule it settles on. The program's own tests build feed bytes and check all
three refusals.

## Regenerating

Generated files are never edited by hand; `cargo test` fails when one is stale:

```sh
cargo build
T=target/debug/tock
$T rule rules/layoffs.shi --emit text > rules/layoffs/RULE.md
$T rule rules/layoffs.shi --emit json > rules/layoffs/rule.json
$T rule rules/layoffs.shi --emit ts > rules/layoffs/count.ts
for n in layoffs hours70; do   # every rule but the BLS series
  $T rule rules/$n.shi --emit blood > rules/$n/blood/count.blood
  $T rule rules/$n.shi --emit blood-package > rules/$n/blood/package.blood
done
$T rule rules/layoffs.shi --emit anchor > examples/trenches/programs/layoffs_settle/src/lib.rs
$T rule rules/layoffs.shi --emit manifest > examples/trenches/programs/layoffs_settle/Cargo.toml
scripts/vintage-example.sh   # everything written from examples/vintage/*.shi
```

## The paper record's rules

Tickerz keeps a forward-only paper record: a simulator that stakes on its own indexes on paper, never
on a venue, and keeps score. The one source of its rules is tickerz's `engine/paper-rules.json`;
`engine/paper.py` runs it daily, `src/lib/paper/rules.ts` mirrors it and `lean/Paper.lean` proves
it. [`paper_rules.shi`](../examples/trenches/programs/paper_rules/src/lib.shi) states the same rules
in tock, so an agent can read a strategy, change it and check it against the record. Amounts are
thousandths of one unit stake.

| rule | in tock | what it does |
|---|---|---|
| side | `side_for(kind, z_milli)` | a revert rule bets against the surprise (side = -sign z), a continue rule with it. A z of 0 reads as down |
| entry | `enters(z_milli)` | a surprise enters at abs(z) of 2000 or more |
| price | `fair_of`, `price_milli` | fair = share of baseline values on the bet's side among those that differ from the print, half up. No stake when fair + 23 > 975; else min(975, max(25, fair + 23)) |
| outcome | `outcome_of(side, change)` | no change is void; a change the bet's way wins; any other loses |
| pnl | `pnl_milli(outcome, price)` | a win pays 1000 - price, a loss costs the price, a void pays 0 |
| stop | `step`, `fold`, `crosses_stop` | cum and peak folded over settlements in order; stopped once peak - cum reaches 10000, checked after every settlement, never lifted |
| break even | `edge_at(hit, price)` | expected P&L is 1000 (hit - price) |

The rules H1 (revert on YESNO and TRENCHES), H2 (continue on ICE) and X1 (continue on the callable
non-harm indexes) are `RULES`; OD, STRAPPED and ROADKILL are `EXCLUDED`. The program has no
program id, no account and no instruction: it places nothing, reads no venue price (Kalshi's and
Polymarket's terms bar derived statistics without written consent) and moves no money.

The golden tables in `tests/fixtures/paper` come from tickerz's own `rules.ts`, run on
`paper-rules.json` at the commit `source.json` names: every sign of z and of the change, fair 0, 952,
953 and 1000, half-up rounding, ties, stops that land mid-batch and seeded cases. Three columns
`rules.ts` does not export come from the lines that state them, and the script refuses to run when
those lines change: `enters` (the entry test in `engine/paper.py`), `fair` (the fair line inside
`priceMilli`) and `crosses` (the first step `fold` reports stopped). The script reads every file at
the checkout's HEAD and refuses local changes to them. The program runs on
them in its own `tests/golden.rs` against the real Anchor crates (CI, anchor job).
`lean/PaperTables.lean` checks the price, outcome and side tables and the named stop paths in Lean
with `decide`, and `tests/paper.rs` fails when the .shi's constants or rules leave
`paper-rules.json`, or when the Lean tables and the CSVs differ. To refresh them from a tickerz
checkout:

```sh
node --experimental-strip-types scripts/paper-golden.mts ../tickerz
cargo run -- build examples/trenches --emit-only
cargo test --manifest-path examples/trenches/Cargo.toml -p paper_rules
./scripts/lean-check.sh
```

## The code hash

The rule hash is the hash of the words, in the tickerz-rule/1 form the oracle already publishes,
so it does not name the columns the counter reads: `= st` and `= state_code` give the same rule
hash. `tock rule r.shi --emit code-hash` is the sha256 of `--emit bindings`, a canonical JSON that
names the rule hash, the file, the row, period and value columns, `all N`, the week's end day,
the decimals and `still_filling`. Change any of them and the code hash moves. The TypeScript counter
exports it as `CODE_HASH`, RULE.md prints it and the settlement program carries it. Putting the
bindings into the published hash itself is a new rule version, and goes through the verifier.

## Not yet

- Sources other than one CSV file or one JSON document: several files summed, a chain's own records,
  a period spread over two fields (BLS writes a year and `M01`). `$JOBS` and `$CPI` need that and a
  `change` and `percent change` transform.
- Transforms other than none, and aggregations other than a sum over a fixed set or a count of rows (filtered
  and windowed or not).
- A filter or a window with a `vintage`, a filter on more than one figure, and a Lean replay of a filtered count
  from the CLI (`lean/WindowCount.lean` holds the cases `tests/window.rs` writes).
- Verifying the publisher's Ed25519 signature on the report inside the settlement program; it
  trusts the oracle program's account, which only the publisher can write.
- The playground and the tour: they run the compiler as WebAssembly, which checks `no_cap` blocks
  but has no page for the other targets yet.
