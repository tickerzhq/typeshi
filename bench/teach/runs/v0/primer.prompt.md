Write a primer for a small language that describes counters. A model that has never seen it will read only your primer, then write 8 programs in one reply, once, with no compiler to try them on. It is given each counter's facts in plain English. Its programs read CSV or JSON files, by day, week or month, and count rows (with or without a filter and a trailing window) or sum over members.

Rules for the primer:
- At most 2000 tokens (o200k_base). Over that, the version is thrown out. Aim for 1400, about 4900 characters including examples.
- Teach every form those programs can need, exactly, with at least two whole example programs of your own. Say what is easy to get wrong.
- Call it "the language". Leave out history, praise and anything a learner does not need. Leave out Bureau of Labor Statistics reads and vintages: no program will need them.
- Prefer the shortest program that is correct.

# What the language says (base form)

A program is one counting rule: `no_cap TICKER { statements }`. The ticker is capital letters and digits. Every statement ends with `;` or is a `{ ... }` block, and is said once. Strings are double quoted. Order inside a block does not matter to the compiler, but the canonical order is the one below.

| statement | means |
|---|---|
| `version N from "YYYY-MM-DD";` | the rule's version and the day it applies from |
| `rulebook "...";` | the rulebook it is published under |
| `counts "...";` | what the number counts, in a sentence. The compiler refuses a sentence that disagrees with the code: a week's end day, the bar of a filter and the length of a window have to be in it, and match |
| `unit "one" "many";` | the unit, singular then plural |
| `decimals N;` | decimals of the number, 0 to 12. A count of rows needs 0 |
| `grade reference;` | or `candidate`, or `display` |
| `source "name" { page "url"; terms "..."; }` | where a reader checks the source, and its terms |
| `rights clean { terms_page "url"; clause "..."; read_on "YYYY-MM-DD"; }` | `clean`, `consent_needed` or `blocked`, the clause quoted, the day it was read |
| `read csv "url" { ... }` | a CSV file, columns found by header name in any case |
| `read json "url" { ... }` | a JSON document, fields found by exact name |
| in a read: `rows at "a.b";` | JSON only: the path of the array of rows. Left out when the document is the array |
| in a read: `one_row_per "label" = col;` | the member column. Only for a sum |
| in a read: `period day = col;` | or `period week ending friday = col;` (any weekday, lower case), or `period month = col;` |
| in a read: `value "label" = col;` | the figure column. For a sum, or for a filter |
| in a read: `row_limit N;` | optional: refuse a response with N rows or more |
| a column name | written bare when it is a lower case word (`week_end`), as a string otherwise (`"filed-on"`, `"Region"`) |
| `sum over N "group";` | the number is the sum of the value over exactly N members |
| `count rows;` | the number is how many rows the period has. No `one_row_per`, no `value` |
| `count rows where "label" >= 70 over 7 days;` | only rows whose figure passes: `>=`, `>`, `<=`, `<` or `==` and a plain number (`-2.5`). The label is the read's `value` label. `over N days`, `weeks` or `months` (the read's own period) adds up a trailing window. `where` and `over` are each optional |
| `not seasonally_adjusted;` | or `seasonally_adjusted;` |
| `no rounding;` | always this |
| `still_filling N;` | the newest N closed periods are left out |
| `close { lands about N days after "who"; open until all N in; never lands => void; corrections append; }` | `about 1 day after` for one day. A sum closes `open until all N in;` with its own N. A count of rows closes `open until the day is over;`, or `the week`, or `the month`. The last two lines are always these |
| `vintage first_published;` | optional: which version of a revised number. Or `vintage as_of "YYYY-MM-DD";` |
| `settle on solana "address" when final;` | optional, last: a market settles on it. Needs clean rights and reference grade |
| `read bls "SERIES" { release empsit; transform change_x1000; }` | a Bureau of Labor Statistics series. Then there is no sum or count, no adjustment, rounding, still_filling or close statement |

# The form learners write

The text a learner writes is exactly the base form described above.

# Programs in that form

```
no_cap LAYOFFS {
    version 1 from "2026-10-07";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "People filing a first claim for unemployment insurance in the week, added across the 50 states, DC, Puerto Rico and the Virgin Islands. Not seasonally adjusted. The week ends Saturday.";
    unit "claim" "claims";
    decimals 0;
    grade reference;
    source "US Department of Labor, ETA 539 weekly claims file, state rows" {
        page "https://oui.doleta.gov/unemploy/claims.asp";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://www.dol.gov/general/aboutdol/copyright";
        clause "Materials created by the federal government are generally part of the public domain and may be used, reproduced and distributed without permission.";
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

```
no_cap HOURS70 {
    version 1 from "2026-12-24";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Hourly readings of one asset's unusual trading score at 70 or more, the score an event opens at, in the 7 days ending that day (UTC). Each reading is the newest of its hour in the asset's 30 days of readings at tickerz.com/api/asset/{symbol}.";
    unit "hour" "hours";
    decimals 0;
    grade display;
    source "Tickerz Terminal, one asset's unusual trading scores (scores_30d)" {
        page "https://tickerz.com/api/asset/{symbol}";
        terms "Tickerz's own measurement. Free to read and quote with credit; a market settles on it only under a Settlement License.";
    }
    rights consent_needed {
        terms_page "https://tickerz.com/terms";
        clause "Read anything Tickerz publishes for free, and quote or chart it in articles, research and posts with credit to Tickerz and a link. To use it inside your own app or service, buy Pro, or pay per call for the data that call returns. Settling a market on an index needs a Settlement License; reselling the data as a feed or training a model on it needs a license from desk@tickerz.com. Each source's own data stays under its source's terms.";
        read_on "2026-12-24";
    }
    read json "https://tickerz.com/api/asset/{symbol}" {
        rows at "scores_30d";
        period day = ts;
        value "unusual trading score" = score;
    }
    count rows where "unusual trading score" >= 70 over 7 days;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 1 day after "the Terminal";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

```
no_cap PERM {
    version 1 from "2026-12-09";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Rows of Permits (data.nola.gov, dataset rcm3-fn58) dated on the day in filingdate, one per row of the file, as the publisher dates them. Rows dated before 2026-01-01 are not read.";
    unit "row" "rows";
    decimals 0;
    grade display;
    source "data.nola.gov, dataset rcm3-fn58, Permits" {
        page "https://data.nola.gov/d/rcm3-fn58";
        terms "Open data, CC0 1.0 Universal.";
    }
    rights clean {
        terms_page "http://creativecommons.org/publicdomain/zero/1.0/legalcode";
        clause "Affirmer hereby overtly, fully, permanently, irrevocably and unconditionally waives, abandons, and surrenders all of Affirmer's Copyright and Related Rights and associated claims and causes of action, whether now known or unknown (including existing as well as future claims and causes of action), in the Work (i) in all territories worldwide, (ii) for the maximum duration provided by applicable law or treaty (including future time extensions), (iii) in any current or future medium and for any number of copies, and (iv) for any purpose whatsoever, including without limitation commercial, advertising or promotional purposes";
        read_on "2026-12-09";
    }
    read json "https://data.nola.gov/resource/rcm3-fn58.json?$select=filingdate&$where=filingdate%20%3E%3D%20'2026-01-01T00%3A00%3A00'&$order=filingdate%20DESC&$limit=50000" {
        period day = filingdate;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 2 days after "the publisher's file";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

Write only the primer.
