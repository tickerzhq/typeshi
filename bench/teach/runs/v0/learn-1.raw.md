### POTHOLES
```
no_cap POTHOLES {
    version 1 from "2026-12-20";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Pothole reports filed with the city on the day, one per row of the file.";
    unit "report" "reports";
    decimals 0;
    grade display;
    source "Springfield 311 service requests" {
        page "https://data.springfield.example/311";
        terms "Open data, CC0 1.0 Universal.";
    }
    rights clean {
        terms_page "https://data.springfield.example/terms";
        clause "The city waives all rights in this data.";
        read_on "2026-12-20";
    }
    read csv "https://data.springfield.example/311/potholes.csv" {
        period day = opened_at;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 1 day after "the city's file";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

### LATEFERRY
```
no_cap LATEFERRY {
    version 1 from "2026-12-22";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Ferry sailings that left at least 15 minutes late, in the 7 days ending that day.";
    unit "sailing" "sailings";
    decimals 0;
    grade display;
    source "Harbor Ferries departures feed" {
        page "https://ferries.example/departures";
        terms "Free to read with credit.";
    }
    rights consent_needed {
        terms_page "https://ferries.example/legal";
        clause "Reuse in a product needs our written consent.";
        read_on "2026-12-21";
    }
    read json "https://ferries.example/api/departures" {
        rows at "data.sailings";
        period day = left_at;
        value "minutes late" = delay;
    }
    count rows where "minutes late" >= 15 over 7 days;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 1 day after "the feed";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

### GRAINCARS
```
no_cap GRAINCARS {
    version 1 from "2026-11-02";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday.";
    unit "carload" "carloads";
    decimals 0;
    grade reference;
    source "Rail Traffic Board, weekly grain carloads" {
        page "https://rail.example/grain";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://rail.example/copyright";
        clause "Works of the federal government are not subject to copyright in the United States.";
        read_on "2026-11-01";
    }
    read csv "https://rail.example/grain/weekly.csv" {
        one_row_per "railroad" = rr;
        period week ending friday = week_end;
        value "grain carloads" = cars;
    }
    sum over 4 "railroads";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 5 days after "the board's file";
        open until all 4 in;
        never lands => void;
        corrections append;
    }
    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
}
```

### SOLARGEN
```
no_cap SOLARGEN {
    version 2 from "2026-12-01";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted.";
    unit "gigawatt hour" "gigawatt hours";
    decimals 1;
    grade candidate;
    source "Grid Operator, monthly generation by region" {
        page "https://grid.example/generation";
        terms "Free to reuse with attribution.";
    }
    rights clean {
        terms_page "https://grid.example/terms";
        clause "You may copy, publish and adapt this information.";
        read_on "2026-11-30";
    }
    read json "https://grid.example/api/solar" {
        rows at "items";
        one_row_per "region" = "Region";
        period month = "month-start";
        value "generation" = "gen-gwh";
    }
    sum over 3 "grid regions";
    not seasonally_adjusted;
    no rounding;
    still_filling 1;
    close {
        lands about 20 days after "the operator's monthly file";
        open until all 3 in;
        never lands => void;
        corrections append;
    }
}
```

### FREEZES
```
no_cap FREEZES {
    version 1 from "2026-12-23";
    rulebook "Rulebook v0.3, 2026-12-20";
    counts "Station readings below -5 degrees in the 3 days ending that day.";
    unit "reading" "readings";
    decimals 0;
    grade display;
    source "Alpine Weather Service station log" {
        page "https://alpine.example/stations";
        terms "Personal use only.";
    }
    rights blocked {
        terms_page "https://alpine.example/terms";
        clause "Commercial use of station data is prohibited.";
        read_on "2026-12-22";
    }
    read csv "https://alpine.example/stations/log.csv" {
        period day = "ObservedOn";
        value "temperature" = temp_c;
    }
    count rows where "temperature" < -5 over 3 days;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 2 days after "the station log";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

### RECALLS
```
no_cap RECALLS {
    version 1 from "2026-12-15";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Product recalls announced in the week, one per row of the file. The week ends Sunday.";
    unit "recall" "recalls";
    decimals 0;
    grade reference;
    source "Safety Commission recall list, by announcement week" {
        page "https://safety.example/recalls";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://safety.example/policies";
        clause "Works of the federal government are not subject to copyright in the United States.";
        read_on "2026-12-14";
    }
    read json "https://safety.example/api/recalls.json" {
        period week ending sunday = "weekEnding";
        row_limit 5000;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 3 days after "the commission's list";
        open until the week is over;
        never lands => void;
        corrections append;
    }
}
```

### TOLLREV
```
no_cap TOLLREV {
    version 1 from "2026-12-10";
    rulebook "Rulebook v0.3, 2026-12-20";
    counts "Toll revenue collected on the day, in dollars, added across the 2 bridges.";
    unit "dollar" "dollars";
    decimals 2;
    grade candidate;
    source "Bridge Authority daily toll ledger" {
        page "https://bridges.example/tolls";
        terms "Public record.";
    }
    rights clean {
        terms_page "https://bridges.example/records";
        clause "Public records may be inspected and copied by any person.";
        read_on "2026-12-09";
    }
    read csv "https://bridges.example/tolls/daily.csv" {
        one_row_per "bridge" = bridge;
        period day = date;
        value "toll revenue" = revenue;
    }
    sum over 2 "bridges";
    not seasonally_adjusted;
    no rounding;
    still_filling 2;
    close {
        lands about 4 days after "the authority's ledger";
        open until all 2 in;
        never lands => void;
        corrections append;
    }
}
```

### BIGQUAKES
```
no_cap BIGQUAKES {
    version 1 from "2026-12-18";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Catalog entries with a magnitude above 6.5 in the 3 months ending that month.";
    unit "quake" "quakes";
    decimals 0;
    grade display;
    source "Seismic Network monthly catalog" {
        page "https://quakes.example/catalog";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://quakes.example/use";
        clause "Works of the federal government are not subject to copyright in the United States.";
        read_on "2026-12-17";
    }
    read json "https://quakes.example/api/catalog" {
        rows at "catalog";
        period month = "month";
        value "magnitude" = mag;
        row_limit 20000;
    }
    count rows where "magnitude" > 6.5 over 3 months;
    not seasonally_adjusted;
    no rounding;
    still_filling 1;
    close {
        lands about 10 days after "the network's catalog";
        open until the month is over;
        never lands => void;
        corrections append;
    }
}
```