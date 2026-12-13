# Recount October 2026 in New Orleans

The homepage runs the [public typeshi counters](https://github.com/tickerzhq/tickerz-open/tree/main/oracle/src/data/typeshi/factory) on saved City of New Orleans records. It compares each daily count with the corresponding historical value from Tickerz. Both indexes are display only. The city can revise its records, and these readings cannot settle a market.

| Index | City dataset and date field | Saved rows | Reported days | Tickerz API and its `as_of` timestamp (UTC) |
| --- | --- | ---: | ---: | --- |
| [PERM](perm.json) | [Permits](https://data.nola.gov/d/rcm3-fn58), `filingdate` | [1,175](perm.rows.json) | 31 | [PERM](https://tickerz.com/api/v1/indices/PERM) · 2026-12-13T01:36:55.260Z |
| [STRPA](strpa.json) | [Short-Term Rental Permit Applications](https://data.nola.gov/d/en36-xvxg), `application_date` | [117](strpa.rows.json) | 25 | [STRPA](https://tickerz.com/api/v1/indices/STRPA) · 2026-12-13T02:25:23.558Z |

The city publishes these records under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each saved object contains only the original timestamp. Two rows with the same timestamp count twice.

We reconstructed [perm.shi](perm.shi) and [strpa.shi](strpa.shi) from the canonical rule JSON and column bindings in the public counters, using the [PERM example](https://github.com/tickerzhq/typeshi/blob/main/site/fixtures/lean/perm.shi) and the [counting rule grammar](https://github.com/tickerzhq/typeshi/blob/main/docs/rules.md). The offline test compiles both files with the browser compiler and checks the rule and code hashes against the counters. Matching hashes establish the same rule and counting inputs. The original source text may differ.

## Reproduce the comparison

From the repository's `site/` directory, run `node --test scripts/recount.test.mjs` with Node 22.18 or later. The test uses the saved inputs and runs offline.

1. Each index file gives the exact city query in `datasetUrl`. The full responses contained 15,286 PERM rows and 2,820 STRPA rows. Discard any response that reaches the 50,000-row query limit because it may be incomplete.
2. Keep rows dated October 1 through 31, 2026, inclusive. Read the first ten characters of the timestamp as the city's calendar date, without converting time zones. Count one per row on that date.
3. From `apiUrl`, keep the `period` and `value` of each nonprovisional entry in `days` within that same range. The saved `reported` array holds those pairs. Compare every date and value with the counter output.

Neither source reports STRPA on October 3, 4, 18, 20, 25 or 31. Those days stay absent. A missing reading does not establish a count of zero.
