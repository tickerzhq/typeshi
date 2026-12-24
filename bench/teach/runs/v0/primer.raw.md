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