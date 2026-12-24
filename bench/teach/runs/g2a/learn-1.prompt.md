# Primer: the language

A program describes one counter: a number per day, week or month, read from a CSV or JSON file. It is plain lines, one item per line. There are no braces, semicolons or comments, and no quotes around texts. Never wrap a long text onto a second line.

## Lines 1 to 9: always present, in this order

1. `TICKER date grade unit`
2. rulebook
3. counts sentence
4. source name
5. source page url
6. source terms
7. `status terms-url`
8. rights clause, word for word
9. `csv url` or `json url`

Lines 2 to 6 and 8 are bare text with no keyword. Copy given texts and urls exactly, including any quote marks, apostrophes and dates inside them.

**Line 1**, e.g. `RAIN 20260301 reference station`
- Ticker: capital letters and digits.
- Date: the day the rule applies from, as YYYYMMDD.
- Grade: `reference`, `candidate` or `display`.
- Version: omit if 1. Otherwise put it after the ticker: `RAIN v2 20260301 ...`
- Decimals: omit if 0. Otherwise put the number between grade and unit: `reference 1 percent|percent`. A count always has 0.
- Unit: write only the singular if the plural is exactly singular + `s` (`claim`). Otherwise write both: `entry|entries`, `person|people`, `percent|percent`.

**Line 7**, e.g. `clean https://x.gov/terms`
- Status: `clean`, `consent_needed` or `blocked`.
- With no date, it means the terms were read on the line 1 date. If they were read on any other day, write that day: `clean 20260215 https://x.gov/terms`. Compare the two dates every time.

## Then the short lines: each at most once, in this order

| line | use |
|---|---|
| `rows a.b` | JSON only: path to the array of rows. Omit if the document itself is the array |
| `per label\|column` | member column. Required for a sum, forbidden for a count |
| `day column`, `month column` or `week friday column` | required: the period column. A week names its last day in lower case |
| `value label\|column` | figure column. Required for a sum or a filter, forbidden for a count without a filter |
| `limit N` | only if asked: refuse a response with N rows or more |
| `sum N group` or `count ...` | required: exactly one |
| `+N who` | required: timing |
| `settle address` | only if a market settles on it. Needs `clean` and `reference` |

Write column names as they appear in the file, without quotes, even with capitals, spaces or hyphens: `day Filed On`. In `per` and `value`, the label comes first and the column after the bar.

**The number**
- `sum 53 jurisdictions`: adds the value over exactly 53 members.
- `count`: all rows in the period.
- `count >= 70`: rows whose `value` figure passes. Operators: `>=` `>` `<=` `<` `==`. The number is plain, such as `-2.5`. Do not repeat the label.
- `count over 7`: a trailing window of 7 of the program's own periods (days, weeks or months). Write no period word.
- `count >= 70 over 7`: both.

**Timing**
- `+10 the states' file`: lands about 10 days after the states' file. Always write the plus sign.
- `2 +10 the states' file`: the newest 2 closed periods are also left out as still filling. Omit the first number if it is 0.
- `sa +10 ...` or `sa 2 +10 ...`: seasonally adjusted. Without `sa` it means not adjusted.

## The counts sentence must match the code

It must contain:
- for a weekly program, the week's end day: `The week ends Saturday.`
- for a filter, its number: `at 70 or more`
- for a window, its length: `in the 7 days ending that day`

If you are given a sentence, copy it. If you write one, include all that apply.

## Example 1: weekly sum, CSV

Version 2, 1 decimal, terms read on a different day, newest 2 weeks left out.

```
FLUBEDS v2 20260301 reference 1 bed
Rulebook v1.0, 2026-02-20
Average beds filled by flu patients in the week, added across 50 states. Not seasonally adjusted. The week ends Friday.
Health Office, weekly beds file
https://health.example.gov/beds
US government work, public domain.
clean 20260215 https://health.example.gov/terms
Files on this site are in the public domain.
csv https://health.example.gov/beds.csv
per state|State
week friday Week Ending
value flu beds|flu_beds
sum 50 states
2 +5 the Health Office's file
```

## Example 2: daily count with filter and window, JSON

Terms read on the line 1 date, so line 7 has no date.

```
BIGQUAKE 20260410 display quake
Rulebook v1.0, 2026-02-20
Earthquakes of magnitude 4.5 or more in the 30 days ending that day (UTC).
Quake Center, event list
https://quakes.example.org/events
Free to quote with credit.
consent_needed https://quakes.example.org/terms
Commercial use needs written consent.
json https://quakes.example.org/api/events.json
rows data.events
day time
value magnitude|mag
count >= 4.5 over 30
+1 the Quake Center
```

## Example 3: endings that differ

A plain monthly count, where the JSON document is itself the array, ends after line 9 with only:

```
month issued-on
count
+3 the city's file
```

## Easy to get wrong

- Leaving out one of lines 1 to 9, or splitting one over two lines.
- Dates: YYYYMMDD in lines 1 and 7, but unchanged inside texts and urls.
- Forgetting the line 7 date when the terms were read on another day, or adding it when the days are the same.
- Writing `person` for person/people: that would mean "persons".
- `value` or `per` on a plain `count`, or a filter without `value`.
- `over 7 days`: write `over 7`.
- Adding lines for rounding, closing, missing data or corrections. These are fixed, so if the facts mention them, write nothing.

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
