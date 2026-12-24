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