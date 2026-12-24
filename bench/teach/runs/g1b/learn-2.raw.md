### POTHOLES
```
POTHOLES 1 2026-12-20 display 0 report|reports
Rulebook v0.2, 2026-10-04
Pothole reports filed with the city on the day, one per row of the file.
Springfield 311 service requests
https://data.springfield.example/311
Open data, CC0 1.0 Universal.
clean 2026-12-20 https://data.springfield.example/terms
The city waives all rights in this data.
csv https://data.springfield.example/311/potholes.csv
day opened_at
count
nsa 0 +1 the city's file
```

### LATEFERRY
```
LATEFERRY 1 2026-12-22 display 0 sailing|sailings
Rulebook v0.2, 2026-10-04
Ferry sailings that left at least 15 minutes late, in the 7 days ending that day.
Harbor Ferries departures feed
https://ferries.example/departures
Free to read with credit.
consent_needed 2026-12-21 https://ferries.example/legal
Reuse in a product needs our written consent.
json https://ferries.example/api/departures
rows data.sailings
day left_at
value minutes late|delay
count minutes late >= 15 over 7
nsa 0 +1 the feed
```

### GRAINCARS
```
GRAINCARS 1 2026-11-02 reference 0 carload|carloads
Rulebook v0.2, 2026-10-04
Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday.
Rail Traffic Board, weekly grain carloads
https://rail.example/grain
US government work, public domain.
clean 2026-11-01 https://rail.example/copyright
Works of the federal government are not subject to copyright in the United States.
csv https://rail.example/grain/weekly.csv
per railroad|rr
week friday week_end
value grain carloads|cars
sum 4/4 railroads
nsa 0 +5 the board's file
settle 838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o
```

### SOLARGEN
```
SOLARGEN 2 2026-12-01 candidate 1 gigawatt hour|gigawatt hours
Rulebook v0.2, 2026-10-04
Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted.
Grid Operator, monthly generation by region
https://grid.example/generation
Free to reuse with attribution.
clean 2026-11-30 https://grid.example/terms
You may copy, publish and adapt this information.
json https://grid.example/api/solar
rows items
per region|Region
month month-start
value generation|gen-gwh
sum 3/3 grid regions
nsa 1 +20 the operator's monthly file
```

### FREEZES
```
FREEZES 1 2026-12-23 display 0 reading|readings
Rulebook v0.3, 2026-12-20
Station readings below -5 degrees in the 3 days ending that day.
Alpine Weather Service station log
https://alpine.example/stations
Personal use only.
blocked 2026-12-22 https://alpine.example/terms
Commercial use of station data is prohibited.
csv https://alpine.example/stations/log.csv
day ObservedOn
value temperature|temp_c
count temperature < -5 over 3
nsa 0 +2 the station log
```

### RECALLS
```
RECALLS 1 2026-12-15 reference 0 recall|recalls
Rulebook v0.2, 2026-10-04
Product recalls announced in the week, one per row of the file. The week ends Sunday.
Safety Commission recall list, by announcement week
https://safety.example/recalls
US government work, public domain.
clean 2026-12-14 https://safety.example/policies
Works of the federal government are not subject to copyright in the United States.
json https://safety.example/api/recalls.json
week sunday weekEnding
limit 5000
count
nsa 0 +3 the commission's list
```

### TOLLREV
```
TOLLREV 1 2026-12-10 candidate 2 dollar|dollars
Rulebook v0.3, 2026-12-20
Toll revenue collected on the day, in dollars, added across the 2 bridges.
Bridge Authority daily toll ledger
https://bridges.example/tolls
Public record.
clean 2026-12-09 https://bridges.example/records
Public records may be inspected and copied by any person.
csv https://bridges.example/tolls/daily.csv
per bridge|bridge
day date
value toll revenue|revenue
sum 2/2 bridges
nsa 2 +4 the authority's ledger
```

### BIGQUAKES
```
BIGQUAKES 1 2026-12-18 display 0 quake|quakes
Rulebook v0.2, 2026-10-04
Catalog entries with a magnitude above 6.5 in the 3 months ending that month.
Seismic Network monthly catalog
https://quakes.example/catalog
US government work, public domain.
clean 2026-12-17 https://quakes.example/use
Works of the federal government are not subject to copyright in the United States.
json https://quakes.example/api/catalog
rows catalog
month month
value magnitude|mag
limit 20000
count magnitude > 6.5 over 3
nsa 1 +10 the network's catalog
```