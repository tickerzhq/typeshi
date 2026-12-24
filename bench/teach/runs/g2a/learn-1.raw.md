### POTHOLES
```
POTHOLES 20261220 display report
Rulebook v0.2, 2026-10-04
Pothole reports filed with the city on the day, one per row of the file.
Springfield 311 service requests
https://data.springfield.example/311
Open data, CC0 1.0 Universal.
clean https://data.springfield.example/terms
The city waives all rights in this data.
csv https://data.springfield.example/311/potholes.csv
day opened_at
count
+1 the city's file
```

### LATEFERRY
```
LATEFERRY 20261222 display sailing
Rulebook v0.2, 2026-10-04
Ferry sailings that left at least 15 minutes late, in the 7 days ending that day.
Harbor Ferries departures feed
https://ferries.example/departures
Free to read with credit.
consent_needed 20261221 https://ferries.example/legal
Reuse in a product needs our written consent.
json https://ferries.example/api/departures
rows data.sailings
day left_at
value minutes late|delay
count >= 15 over 7
+1 the feed
```

### GRAINCARS
```
GRAINCARS 20261102 reference carload
Rulebook v0.2, 2026-10-04
Carloads of grain originated in the week, added across the 4 large railroads. Not seasonally adjusted. The week ends Friday.
Rail Traffic Board, weekly grain carloads
https://rail.example/grain
US government work, public domain.
clean 20261101 https://rail.example/copyright
Works of the federal government are not subject to copyright in the United States.
csv https://rail.example/grain/weekly.csv
per railroad|rr
week friday week_end
value grain carloads|cars
sum 4 railroads
+5 the board's file
settle 838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o
```

### SOLARGEN
```
SOLARGEN v2 20261201 candidate 1 gigawatt hour
Rulebook v0.2, 2026-10-04
Solar power generated in the month, in gigawatt hours, added across the 3 grid regions, not seasonally adjusted.
Grid Operator, monthly generation by region
https://grid.example/generation
Free to reuse with attribution.
clean 20261130 https://grid.example/terms
You may copy, publish and adapt this information.
json https://grid.example/api/solar
rows items
per region|Region
month month-start
value generation|gen-gwh
sum 3 grid regions
1 +20 the operator's monthly file
```

### FREEZES
```
FREEZES 20261223 display reading
Rulebook v0.3, 2026-12-20
Station readings below -5 degrees in the 3 days ending that day.
Alpine Weather Service station log
https://alpine.example/stations
Personal use only.
blocked 20261222 https://alpine.example/terms
Commercial use of station data is prohibited.
csv https://alpine.example/stations/log.csv
day ObservedOn
value temperature|temp_c
count < -5 over 3
+2 the station log
```

### RECALLS
```
RECALLS 20261215 reference recall
Rulebook v0.2, 2026-10-04
Product recalls announced in the week, one per row of the file. The week ends Sunday.
Safety Commission recall list, by announcement week
https://safety.example/recalls
US government work, public domain.
clean 20261214 https://safety.example/policies
Works of the federal government are not subject to copyright in the United States.
json https://safety.example/api/recalls.json
week sunday weekEnding
limit 5000
count
+3 the commission's list
```

### TOLLREV
```
TOLLREV 20261210 candidate 2 dollar
Rulebook v0.3, 2026-12-20
Toll revenue collected on the day, in dollars, added across the 2 bridges.
Bridge Authority daily toll ledger
https://bridges.example/tolls
Public record.
clean 20261209 https://bridges.example/records
Public records may be inspected and copied by any person.
csv https://bridges.example/tolls/daily.csv
per bridge|bridge
day date
value toll revenue|revenue
sum 2 bridges
2 +4 the authority's ledger
```

### BIGQUAKES
```
BIGQUAKES 20261218 display quake
Rulebook v0.2, 2026-10-04
Catalog entries with a magnitude above 6.5 in the 3 months ending that month.
Seismic Network monthly catalog
https://quakes.example/catalog
US government work, public domain.
clean 20261217 https://quakes.example/use
Works of the federal government are not subject to copyright in the United States.
json https://quakes.example/api/catalog
rows catalog
month month
value magnitude|mag
limit 20000
count > 6.5 over 3
1 +10 the network's catalog
```