# Primer: the language

A program is one counting rule: `no_cap TICKER { statements }`. The ticker uses only capital letters and digits. Every statement ends with `;` or is a `{ ... }` block (no `;` after `}`), and appears once. Strings use double quotes. Write the statements in the order shown here.

## Example 1: sum over members, CSV, weekly

```
no_cap GASSTOCK {
    version 1 from "2026-11-02";
    rulebook "Rulebook v1";
    counts "Barrels of gasoline in storage, added across the 5 districts. Not seasonally adjusted. The week ends Friday.";
    unit "barrel" "barrels";
    decimals 0;
    grade reference;
    source "Energy office, weekly stocks file" {
        page "https://example.gov/stocks";
        terms "Public domain.";
    }
    rights clean {
        terms_page "https://example.gov/terms";
        clause "This file is in the public domain.";
        read_on "2026-11-02";
    }
    read csv "https://example.gov/stocks.csv" {
        one_row_per "district" = "District-Code";
        period week ending friday = week_end;
        value "gasoline stocks" = barrels;
    }
    sum over 5 "districts";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 5 days after "the energy office";
        open until all 5 in;
        never lands => void;
        corrections append;
    }
    settle on solana "PASTE_THE_GIVEN_ADDRESS" when final;
}
```

## Example 2: filtered row count with a trailing window, JSON, daily

```
no_cap HOTDAYS {
    version 1 from "2026-11-02";
    rulebook "Rulebook v1";
    counts "Station readings with a temperature at 35.5 or more, in the 14 days ending that day.";
    unit "reading" "readings";
    decimals 0;
    grade display;
    source "City weather API" {
        page "https://example.org/weather";
        terms "Free to quote with credit.";
    }
    rights consent_needed {
        terms_page "https://example.org/terms";
        clause "Commercial use needs written consent.";
        read_on "2026-11-02";
    }
    read json "https://example.org/api/readings" {
        rows at "data.readings";
        period day = "readAt";
        value "temperature" = temp;
    }
    count rows where "temperature" >= 35.5 over 14 days;
    not seasonally_adjusted;
    no rounding;
    still_filling 2;
    close {
        lands about 1 day after "the weather API";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

## Choices

**Header**
- `decimals N;` is 0 to 12. A row count needs 0.
- `grade` is `reference`, `candidate` or `display`.
- `rights` is `clean`, `consent_needed` or `blocked`. Quote the clause as given.
- Dates are `"YYYY-MM-DD"`.

**Read block**, in this order:
- `rows at "a.b";` is JSON only: the path to the array of rows. Leave it out when the document itself is the array.
- `one_row_per "label" = col;` is for a sum only.
- `period day = col;` or `period week ending friday = col;` (any weekday, lower case) or `period month = col;`
- `value "label" = col;` is for a sum or a `where` filter only.
- `row_limit N;` is optional: refuse a response with N rows or more.

**Column names**: bare only when a lower case word (`week_end`). Otherwise quote them: `"filed-on"`, `"Region"`, `"readAt"`. JSON fields must match exactly, including case; CSV headers match in any case.

**The number**, exactly one of:
- `sum over N "group";` needs `one_row_per` and `value`.
- `count rows;` takes neither `one_row_per` nor `value`.
- `count rows over 3 months;` is a window with no filter, so no `value`.
- `count rows where "label" < -2.5;` is a filter with no window. It needs `value`.
- `count rows where "label" >= 70 over 4 weeks;` has both, in that order.

Operators are `>=`, `>`, `<=`, `<`, `==`, followed by a plain number. The `where` label must be identical to the `value` label. The window's unit is the read's own period: `days` for day, `weeks` for week, `months` for month.

**After the number**
- `not seasonally_adjusted;` or `seasonally_adjusted;`
- `no rounding;` always.
- `still_filling N;` leaves out the newest N closed periods. Use 0 if none.

**Close block**
- `lands about N days after "who";` but `about 1 day after` for one.
- A sum: `open until all N in;` with the same N as `sum over N`.
- A row count: `open until the day is over;`, `open until the week is over;` or `open until the month is over;`, matching the read's period.
- The last two lines never change.

**Settle**: `settle on solana "address" when final;` is optional and last. Write it only when a market settles on the number. It needs `rights clean` and `grade reference`.

## Easy to get wrong

The compiler checks the `counts` sentence against the code. It must state, and match:
- the week's end day, for any weekly read, counts included: "The week ends Friday."
- the filter's bar, with the same number and direction: "at 70 or more" for `>=`, "above 70" for `>`, "at 70 or less" for `<=`, "below 70" for `<`, "exactly 70" for `==`
- the window's length: "in the 4 weeks ending that week"

Write these as digits, and mention no other bar, window or end day. Keep the adjustment and the member count in agreement with the code too.

Also check:
- A row count has no `one_row_per`, even if the file has a member column.
- An unfiltered count has no `value`, even if the file has a figure column.
- `rows at` never appears in a CSV read.
- `source`, `rights`, `read` and `close` are blocks; every line inside them ends with `;`.
- Leave out optional statements the facts do not call for, and add no comments.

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
