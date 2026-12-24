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