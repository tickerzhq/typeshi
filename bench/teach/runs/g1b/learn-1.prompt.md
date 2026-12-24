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

# Your task

Write 8 programs in the language above. You have one try and nothing to run. Every fact must be carried word for word. No comments.

Answer with, for each task, a line `### NAME` (the task's name) and then one fenced block holding the whole program. Nothing else.

Every task asks for one counter: a program that reads one data file and gives one number per period (a day, a week or a month), and that carries the stated facts word for word. What every counter must do:

- A period is the first 10 characters of its field, and must be a real calendar day (2026-02-30 is not). A row without one is skipped. A week is keyed by the day it ends on and a month by its first day; a row keyed by any other day is skipped. CSV columns are found by header name in any case, JSON fields by exact name.
- Only periods that are over are reported. A day or week is over once today is past its key; a month is over once today is on or after the first of the next month. Periods with no rows are not reported.
- A figure is a plain decimal number. In JSON it may be a string holding one, or a whole JSON number; a JSON number with a fraction is not a figure. A row whose figure is needed and is not one is skipped as if absent.
- A sum: member names are upper-cased. The same member twice in a period with the same figure counts once; with different figures the period is not reported. A period is reported only when exactly the stated number of members is in. The sum is exact, then rounded half up to the stated decimals.
- A count of rows: every row counts once, even a repeated one. With a filter, a row that fails the filter adds nothing but its period still counts as read (so it can report 0). With a window of N periods, each read period reports the total over the N periods ending with it (calendar periods, read or not), and a period whose window starts before the first period read is left out.
- Periods still filling in are dropped last, from the newest reported.

### POTHOLES
Version 1, applies from 2026-12-20, published under "Rulebook v0.2, 2026-10-04". Grade: display. Unit: "report", plural "reports". Decimals: 0.
What it counts, word for word: "Pothole reports filed with the city on the day, one per row of the file."
Source: "Springfield 311 service requests", page https://data.springfield.example/311, terms "Open data, CC0 1.0 Universal."
Rights: clean. Terms page https://data.springfield.example/terms, clause "The city waives all rights in this data.", read on 2026-12-20.
Data: the CSV file https://data.springfield.example/311/potholes.csv. The day is in column `opened_at`.
Number: how many rows the day has. Not seasonally adjusted, no rounding. No day is left out as still filling in.
Close: lands about 1 day after "the city's file". A day stays open until it is over, one that never lands is void, corrections append.

### LATEFERRY
Version 1, applies from 2026-12-22, published under "Rulebook v0.2, 2026-10-04". Grade: display. Unit: "sailing", plural "sailings". Decimals: 0.
What it counts, word for word: "Ferry sailings that left at least 15 minutes late, in the 7 days ending that day."
Source: "Harbor Ferries departures feed", page https://ferries.example/departures, terms "Free to read with credit."
Rights: consent_needed. Terms page https://ferries.example/legal, clause "Reuse in a product needs our written consent.", read on 2026-12-21.
Data: the JSON document https://ferries.example/api/departures. The rows are the array at `data.sailings`. The day is in field `left_at`. The minutes late is in field `delay`.
Number: how many rows have a minutes late at least 15, over the 7 days ending with each day. Not seasonally adjusted, no rounding. No day is left out as still filling in.
Close: lands about 1 day after "the feed". A day stays open until it is over, one that never lands is void, corrections append.

### GRAINCARS
Version 1, applies from 2026-11-02, published under "Rulebook v0.2, 2026-10-04". Grade: reference. Unit: "carload", plural "carloads". Decimals: 0.
What it counts, word for word: "Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday."
Source: "Rail Traffic Board, weekly grain carloads", page https://rail.example/grain, terms "US government work, public domain."
Rights: clean. Terms page https://rail.example/copyright, clause "Works of the federal government are not subject to copyright in the United States.", read on 2026-11-01.
Data: the CSV file https://rail.example/grain/weekly.csv. The week (ending friday) is in column `week_end`. There is one row per railroad, in column `rr`. The grain carloads is in column `cars`.
Number: the sum of grain carloads over all 4 railroads, per week. Not seasonally adjusted, no rounding. No week is left out as still filling in.
Close: lands about 5 days after "the board's file". A week stays open until all 4 are in, one that never lands is void, corrections append.
A market settles on it on Solana when final, through oracle program 838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o.

### SOLARGEN
Version 2, applies from 2026-12-01, published under "Rulebook v0.2, 2026-10-04". Grade: candidate. Unit: "gigawatt hour", plural "gigawatt hours". Decimals: 1.
What it counts, word for word: "Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted."
Source: "Grid Operator, monthly generation by region", page https://grid.example/generation, terms "Free to reuse with attribution."
Rights: clean. Terms page https://grid.example/terms, clause "You may copy, publish and adapt this information.", read on 2026-11-30.
Data: the JSON document https://grid.example/api/solar. The rows are the array at `items`. The month is in field `month-start`. There is one row per region, in field `Region`. The generation is in field `gen-gwh`.
Number: the sum of generation over all 3 grid regions, per month. Not seasonally adjusted, no rounding. The newest 1 closed month is still filling in and left out.
Close: lands about 20 days after "the operator's monthly file". A month stays open until all 3 are in, one that never lands is void, corrections append.

### FREEZES
Version 1, applies from 2026-12-23, published under "Rulebook v0.3, 2026-12-20". Grade: display. Unit: "reading", plural "readings". Decimals: 0.
What it counts, word for word: "Station readings below -5 degrees in the 3 days ending that day."
Source: "Alpine Weather Service station log", page https://alpine.example/stations, terms "Personal use only."
Rights: blocked. Terms page https://alpine.example/terms, clause "Commercial use of station data is prohibited.", read on 2026-12-22.
Data: the CSV file https://alpine.example/stations/log.csv. The day is in column `ObservedOn`. The temperature is in column `temp_c`.
Number: how many rows have a temperature below -5, over the 3 days ending with each day. Not seasonally adjusted, no rounding. No day is left out as still filling in.
Close: lands about 2 days after "the station log". A day stays open until it is over, one that never lands is void, corrections append.

### RECALLS
Version 1, applies from 2026-12-15, published under "Rulebook v0.2, 2026-10-04". Grade: reference. Unit: "recall", plural "recalls". Decimals: 0.
What it counts, word for word: "Product recalls announced in the week, one per row of the file. The week ends Sunday."
Source: "Safety Commission recall list, by announcement week", page https://safety.example/recalls, terms "US government work, public domain."
Rights: clean. Terms page https://safety.example/policies, clause "Works of the federal government are not subject to copyright in the United States.", read on 2026-12-14.
Data: the JSON document https://safety.example/api/recalls.json. The document itself is the array of rows. The week (ending sunday) is in field `weekEnding`. Refuse a response that reaches the publisher's limit of 5000 rows.
Number: how many rows the week has. Not seasonally adjusted, no rounding. No week is left out as still filling in.
Close: lands about 3 days after "the commission's list". A week stays open until it is over, one that never lands is void, corrections append.

### TOLLREV
Version 1, applies from 2026-12-10, published under "Rulebook v0.3, 2026-12-20". Grade: candidate. Unit: "dollar", plural "dollars". Decimals: 2.
What it counts, word for word: "Toll revenue collected on the day, in dollars, added across the 2 bridges."
Source: "Bridge Authority daily toll ledger", page https://bridges.example/tolls, terms "Public record."
Rights: clean. Terms page https://bridges.example/records, clause "Public records may be inspected and copied by any person.", read on 2026-12-09.
Data: the CSV file https://bridges.example/tolls/daily.csv. The day is in column `date`. There is one row per bridge, in column `bridge`. The toll revenue is in column `revenue`.
Number: the sum of toll revenue over all 2 bridges, per day. Not seasonally adjusted, no rounding. The newest 2 closed days are still filling in and left out.
Close: lands about 4 days after "the authority's ledger". A day stays open until all 2 are in, one that never lands is void, corrections append.

### BIGQUAKES
Version 1, applies from 2026-12-18, published under "Rulebook v0.2, 2026-10-04". Grade: display. Unit: "quake", plural "quakes". Decimals: 0.
What it counts, word for word: "Catalog entries with a magnitude above 6.5 in the 3 months ending that month."
Source: "Seismic Network monthly catalog", page https://quakes.example/catalog, terms "US government work, public domain."
Rights: clean. Terms page https://quakes.example/use, clause "Works of the federal government are not subject to copyright in the United States.", read on 2026-12-17.
Data: the JSON document https://quakes.example/api/catalog. The rows are the array at `catalog`. The month is in field `month`. The magnitude is in field `mag`. Refuse a response that reaches the publisher's limit of 20000 rows.
Number: how many rows have a magnitude above 6.5, over the 3 months ending with each month. Not seasonally adjusted, no rounding. The newest 1 closed month is still filling in and left out.
Close: lands about 10 days after "the network's catalog". A month stays open until it is over, one that never lands is void, corrections append.
