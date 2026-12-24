# Primer: the language

A program describes one counter: a number per day, week or month, read from a CSV or JSON file. It is plain lines. Each item below is exactly one line, however long. There are no quotes, semicolons, braces or comments.

## Lines 1 to 9: always all present, in this order

1. `TICKER date grade unit`, for example `CLAIMS 20260105 reference claim`
   - Ticker: capital letters and digits. Date: the day the rule applies from, as YYYYMMDD. Grade: `reference`, `candidate` or `display`.
   - Version: leave out version 1. Otherwise put it after the ticker: `CLAIMS v2 20260105 reference claim`.
   - Decimals: leave out 0. Otherwise put them before the unit: `RAIN 20260105 display 1 inch|inches`. A count always has 0.
   - Unit: write only the singular if the plural just adds `s`. Otherwise write both: `entry|entries`, `person|people`, `percent|percent`.
2. Rulebook
3. Counts sentence: what the number counts
4. Source name
5. Source page url
6. Source terms
7. `status terms-url`. Status is `clean`, `consent_needed` or `blocked`. If the terms were read on a different day from the line 1 date, put that day between: `clean 20260103 example.org/terms`. Always compare the two dates.
8. The rights clause, word for word
9. `csv url` or `json url`: the file to read

Copy texts exactly, including their apostrophes, quote marks, dates and web addresses.

**The counts sentence must agree with the code.** It must contain:
- for a weekly rule, the week's last day: `The week ends Friday.`
- for a filter, its number: `at 70 or more`
- for a window, its length: `in the 7 days ending that day`

If the sentence you are given has these, copy it unchanged.

**Urls (lines 5, 7 and 9 only)**
- Drop `https://`. Keep the rest exactly, including `www.`, `?`, `%20` and `{symbol}`. Keep `http://` if the url starts with it.
- In lines 7 and 9, if the scheme and host are identical to line 5's, write only the part from the `/` after the host. `www.x.org` and `x.org` are different hosts, so then write the host.
- Line 5 always has its host.

## Then the short lines, each at most once, in this order

| line | when |
|---|---|
| `rows a.b` | JSON only: path of the array of rows. Leave out if the document itself is the array |
| `per label\|column` | the member column. Required for a sum, forbidden for a count |
| `day column`, `month column` or `week friday column` | always one: the period column. A week names its last day in lower case |
| `value label\|column` | the figure column. Required for a sum or a filter, forbidden for a plain count |
| `limit N` | only if the facts say to refuse a response with N rows or more |
| a `sum` or `count` line | always one, see below |
| a timing line | always one, see below |
| `vintage first_published` or `vintage 20260301` | only if the facts name a version of a revised number (the date means as of that day) |
| `settle address` | only if a market settles on it. Needs `clean` and `reference` |

Write column names as they appear in the file, with their capitals, spaces and hyphens: `day Filed On`.

**Sum or count**
- `sum 12 regions`: adds the value over exactly 12 members, then the group's name.
- `count`: all rows in the period.
- `count >= 70`: only rows whose `value` figure passes. Operators: `>=` `>` `<=` `<` `==`. The number is plain, such as `-2.5`. Do not repeat the label.
- `count over 7`: a trailing window of 7 of the rule's own periods (days, weeks or months). Do not write the period word.
- `count >= 70 over 7`: both.

**Timing**: `+days who`, about how many days after whom the number lands.
- `+10 the states' file`: not seasonally adjusted, no periods left out.
- `2 +10 the states' file`: the newest 2 closed periods are left out as still filling.
- `sa +10 the states' file`: seasonally adjusted. With both: `sa 2 +10 the states' file`.
- Always write the `+`.

## Example: weekly CSV sum

The terms are on another host and were read on the from-date. The file is on the source page's host.

```
FLUBEDS 20260302 reference patient
Rulebook v1.0, 2026-02-20
Patients in hospital with flu, added across 12 regions. Not seasonally adjusted. The week ends Friday.
Health Office, weekly flu beds file
health.example.org/flu/beds
Public domain.
clean www.example.org/legal
Data on this site may be reused without permission.
csv /files/beds.csv
per region|Region Code
week friday week_end
value flu patients|patients
sum 12 regions
+5 the hospitals' file
settle 7Yk3examplePq9
```

## Example: daily JSON count with a filter and a window

This is version 2, the terms were read on another day, and the newest closed day is left out.

```
BIGQUAKE v2 20260310 display entry|entries
Rulebook v1.0, 2026-02-20
Catalog entries with a magnitude above 4.5 in the 30 days ending that day (UTC).
Quake Desk, event catalog
quakes.example.com/catalog
Free to read with credit.
consent_needed 20260308 /terms
Ask us before you build a product on this catalog.
json /api/events?order=time%20desc
rows data.events
day eventDate
value magnitude|mag
count > 4.5 over 30
1 +1 the catalog
```

For a plain count of all rows, leave out the `value` line and write `count`.

## Easy to get wrong

- Leaving out one of lines 1 to 9, or wrapping a long text onto a second line.
- Leaving out the read date on line 7 when it differs from line 1, or writing it when it is the same.
- Writing `per` in a count, or `value` in a count without a filter.
- Forgetting `per` or `value` in a sum, or `value` in a filtered count.
- Shortening a url to `/...` when its host is not exactly line 5's.
- Dates are eight digits only on lines 1 and 7 and in `vintage`. Inside texts and urls, keep them as given.
- Adding lines for rounding, closing, missing data or corrections. There are none.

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
