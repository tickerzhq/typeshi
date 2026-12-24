# Primer: the language

A program describes one counter. It is plain lines, one item per line, with no braces, semicolons, comments or quotes around text. Never wrap a long sentence, clause or url. Write only the lines below.

## Lines 1 to 9: always present, in this order, no labels

1. `TICKER version from-date grade decimals one|many`
   - The ticker is capital letters and digits. Dates are `YYYY-MM-DD`.
   - Grade is `reference`, `candidate` or `display`.
   - Decimals is 0 to 12. **A count of rows needs 0.**
   - The unit is singular, a bar, plural. Write both even when equal: `percent|percent`.
2. The rulebook
3. The counts sentence: what the number counts (see "Counts sentence")
4. The source's name
5. The source's page url
6. The source's terms
7. `status read-date terms-page-url`. Status is `clean`, `consent_needed` or `blocked`.
8. The rights clause, word for word
9. `csv url` or `json url`: the data file

## Then the keyword lines: each at most once, in this order

| line | when |
|---|---|
| `rows a.b` | JSON only: path of the array of rows. Leave out if the document itself is the array |
| `per label\|column` | the member column. Sum only, required there |
| `day column` or `week friday column` or `month column` | always one: the period column. A week names its last day, lower case, before the column |
| `value label\|column` | the figure column. Required for a sum or a filter, forbidden for a count without a filter |
| `limit N` | only if the facts say to refuse a response with N rows or more |
| the number line | always one, see below |
| `nsa 0 +10 who` | always, see below |
| `vintage first_published` or `vintage 2026-12-01` | only if the facts ask for the first published figure, or the figure as of a date |
| `settle address` | only if a market settles on it. Needs `clean` and `reference` |

Write column names exactly as in the file, with their capitals, spaces or hyphens and no quotes: `day Filed On`.

**The number line** is one of:

- `sum 12/12 regions`: adds the value over exactly 12 members. Write the member count twice, then the group name.
- `count`: how many rows the period has
- `count label >= 70`: only rows whose figure passes
- `count over 7`: rows in a trailing window
- `count label >= 70 over 7`: both

The label is exactly the label in the `value` line, not the column name. Operators are `>=`, `>`, `<=`, `<`, `==`. The number is plain, such as `-2.5`: no unit, no thousands comma. `over N` counts the read's own periods (days for `day`, weeks for `week`, months for `month`), so write no period word after N.

**The timing line**, `nsa 0 +10 who`:

- `nsa` is not seasonally adjusted; `sa` is seasonally adjusted.
- Next, how many of the newest closed periods are left out as still filling (0 if none).
- Next, `+` and about how many days after it lands.
- Last, who or what it lands after, such as `the publisher's file`.

## Counts sentence

The compiler refuses a sentence that disagrees with the code. It must contain:

- for a weekly read, the end day: `The week ends Friday.`
- for a filter, its number, with wording that matches the operator: `at 70 or more` for `>=`, `above 70` for `>`, `at 70 or less` for `<=`, `below 70` for `<`, `exactly 70` for `==`
- for a window, its length and period: `in the 7 days ending that day`, `in the 4 weeks ending that week`, `in the 3 months ending that month`

## Example: weekly sum from CSV

```
GASUSE 1 2026-11-02 reference 1 barrel|barrels
Rulebook v0.2, 2026-10-04
Barrels of gasoline supplied in the week, added across 5 districts. Not seasonally adjusted. The week ends Friday.
Example Energy Office, weekly supply file
https://energy.example.gov/supply
Government work, public domain.
clean 2026-11-01 https://energy.example.gov/terms
Material on this site is in the public domain and may be reused.
csv https://energy.example.gov/supply.csv
per district|District Code
week friday week_end
value gasoline supplied|Barrels
sum 5/5 districts
nsa 0 +5 the office's file
```

## Example: daily filtered count with a window from JSON

```
BIGQUAKE 1 2026-11-02 display 0 quake|quakes
Rulebook v0.2, 2026-10-04
Earthquakes with a magnitude of 4.5 or more in the 30 days ending that day.
Example Quake Center, event list
https://quakes.example.org/events
Free to quote with credit.
consent_needed 2026-11-01 https://quakes.example.org/terms
Commercial use of the event list requires written consent.
json https://quakes.example.org/api/events.json
rows data.events
day eventDate
value magnitude|mag
limit 20000
count magnitude >= 4.5 over 30
nsa 1 +1 the center's list
```

## Example: the keyword lines of a plain monthly count

No `per` and no `value`:

```
month Issued-On
count
nsa 0 +3 the city's file
```

## Easy to get wrong

- Lines 1 to 9 have no keyword, except `csv` or `json` on line 9. Do not skip or swap any: 4 is the name, 5 the page, 6 the terms.
- Line 7 is status, then date, then url. The clause goes alone on line 8.
- The data file url (line 9) is not the source page (line 5).
- `per` and `value` put the label first and the column after the bar.
- A sum has `per` and `value`. A filtered count has `value` but no `per`. A plain count, with or without a window, has neither.
- There is no word `where`: write `count magnitude >= 4.5`.
- Write `sum 5/5 districts`, not `sum 5 districts`.
- Keep the `+` before the days in the timing line, and never leave that line out.
- `rows` never goes in a CSV program.
- Write nothing about rounding, missing data, corrections or when a period closes. They have no lines.