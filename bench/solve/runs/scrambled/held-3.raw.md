### vending

```
= vending machine with coins, picks, back
) stock events sold refused paid credit

xs = input
stock = xs!"stock"
events = xs!"events"

sold = []
refused = 0
paid = 0
credit = 0

for event in events
  kind = event!0
  if kind = "coin"
    v = event!1
    if v = 1 or v = 2 or v = 5 or v = 10
      credit = credit + v
    else
      refused = refused + 1
  else if kind = "pick"
    item = event!1
    if stock!item = null
      refused = refused + 1
    else
      info = stock!item
      count = info!0
      price = info!1
      if count = 0 or price > credit
        refused = refused + 1
      else
        info!0 = count - 1
        credit = credit - price
        push(sold, item)
  else if kind = "back"
    paid = paid + credit
    credit = 0

{ "sold": sold, "refused": refused, "paid": paid, "credit": credit }
```

### library

```
= library with borrows and returns
) records from day, kind, who, title
refused = []
fines = {}
out = {}

holdings = {}
borrowed = {}
borrow_day = {}

for i in range(len(input))
  record = input!i
  day = record!0
  kind = record!1
  who = record!2
  title = record!3
  
  if kind = "borrow"
    if out!title = null and len(holdings!who % []) < 2
      max_age = 0
      for t in keys(holdings!who % {})
        b_day = borrow_day!who % {}!t
        if day - b_day > max_age
          max_age = day - b_day
      if max_age <= 14
        out!title = who
        holdings!who % {}!title = day
        borrowed!who % {}!title = day
        borrow_day!who % {}!title = day
      else
        push(refused, i)
    else
      push(refused, i)
  else
    if holdings!who % {}!title = null
      push(refused, i)
    else
      b_day = borrowed!who % {}!title
      late = day - b_day - 14
      if late > 0
        fine = min(late, 10)
        fines!who % 0 = fines!who % 0 + fine
      remove(holdings!who % {}, title)
      remove(borrowed!who % {}, title)
      remove(borrow_day!who % {}, title)
      remove(out, title)

fine_list = []
for who in sort(keys(fines))
  if fines!who > 0
    push(fine_list, [who, fines!who])

out_list = sort(keys(out))

{ "refused": refused, "fines": fine_list, "out": out_list }
```

### limiter

```
= rate limiter with rolling window
) limit, window, calls
let = []
refused = {}

for call in input!"calls"
  sec = call!0
  user = call!1
  
  window_start = sec - input!"window"
  count = 0
  
  for other in input!"calls"
    if other!1 = user and other!0 <= sec and other!0 > window_start
      count = count + 1
  
  if count < input!"limit"
    push(let, true)
  else
    push(let, false)
    refused!user = refused!user % 0 + 1

worst = null
max_refused = 0
for user in sort(keys(refused))
  if refused!user > max_refused
    max_refused = refused!user
    worst = user

{ "let": let, "worst": worst }
```

### robot

```
= robot moving in grid
) rows, program, at, facing, bumps, seen
rows = input!"rows"
program = input!"program"

row = 0
col = 0
facing = 0
bumps = 0
seen = {}

for r in range(len(rows))
  for c in range(len(rows!r))
    if rows!r!c = "S"
      row = r
      col = c

seen!str([row, col]) = true
dirs = [[-1, 0], [0, 1], [1, 0], [0, -1]]

i = 0
while i < len(program)
  ch = program!i
  if ch = "F"
    dr = dirs!facing!0
    dc = dirs!facing!1
    nr = row + dr
    nc = col + dc
    if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows!nr) and rows!nr!nc != "#"
      row = nr
      col = nc
      seen!str([row, col]) = true
    else
      bumps = bumps + 1
    i = i + 1
  else if ch = "L"
    facing = (facing - 1 + 4) % 4
    i = i + 1
  else if ch = "R"
    facing = (facing + 1) % 4
    i = i + 1
  else if isdigit(ch)
    j = i
    while j < len(program) and isdigit(program!j)
      j = j + 1
    num = int(program!(i + j - 1))
    if j < len(program)
      rep_ch = program!j
      for rep in range(num)
        if rep_ch = "F"
          dr = dirs!facing!0
          dc = dirs!facing!1
          nr = row + dr
          nc = col + dc
          if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows!nr) and rows!nr!nc != "#"
            row = nr
            col = nc
            seen!str([row, col]) = true
          else
            bumps = bumps + 1
        else if rep_ch = "L"
          facing = (facing - 1 + 4) % 4
        else if rep_ch = "R"
          facing = (facing + 1) % 4
      i = j + 1
    else
      i = j

facing_names = ["up", "right", "down", "left"]

{ "at": [row, col], "facing": facing_names!facing, "bumps": bumps, "seen": len(seen) }
```

### rooms

```
= room booking with ranks
) bookings: name, start, end, rank
plan = []
rejected = []
thrown = []

for booking in input
  name = booking!0
  start = booking!1
  end = booking!2
  rank = booking!3
  
  if end <= start
    push(rejected, name)
    continue
  
  overlaps = []
  for existing in plan
    ex_name = existing!0
    ex_start = existing!1
    ex_end = existing!2
    if start < ex_end and end > ex_start
      push(overlaps, existing)
  
  if len(overlaps) = 0
    push(plan, [name, start, end])
  else
    ex_ranks = map(overlaps, fn(x) rank)
    max_rank = max(ex_ranks)
    if rank > max_rank
      for over in overlaps
        remove(plan, find(plan, over))
        push(thrown, over)
      push(plan, [name, start, end])
    else
      push(rejected, name)

plan = sort(plan, fn(x) x!1)

{ "plan": plan, "rejected": rejected, "thrown": thrown }
```

### monthly

```
= monthly payments with weekday adjustments
start = input!"start"
times = input!"times"
every = input!"every"

year = start!0
month = start!1
day = start!2

result = []

for i in range(times)
  monthdays_map = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if leap(year)
    monthdays_map!2 = 29
  
  max_day = monthdays_map!month
  actual_day = min(day, max_day)
  
  d = days([year, month, actual_day])
  wd = weekday(d)
  
  if wd = 6 or wd = 7
    if wd = 6
      next_monday = d + 2
    else
      next_monday = d + 1
    next_ymd = ymd(next_monday)
    if next_ymd!1 != month
      prev_friday = d - 3
      result_date = ymd(prev_friday)
    else
      result_date = next_ymd
  else
    result_date = [year, month, actual_day]
  
  push(result, result_date)
  
  month = month + every
  while month > 12
    month = month - 12
    year = year + 1

result
```

### template

```
= template with substitutions
text = input!"text"
values = input!"values"

result = ""
i = 0

while i < len(text)
  if text!i = "{"
    if i + 1 < len(text) and text!(i + 1) = "{"
      result = result < "{"
      i = i + 2
    else
      j = i + 1
      while j < len(text) and text!j != "}"
        j = j + 1
      if j = len(text)
        return null
      tag = text!(i + 1 , j)
      pipe_pos = find(tag, "|")
      if pipe_pos >= 0
        name = tag!(0, pipe_pos)
        default = tag!(pipe_pos + 1)
        val = values!name
        if val = null or val = ""
          result = result < default
        else
          result = result < val
      else
        val = values!tag
        if val = null
          result = result < "?"
        else
          result = result < val
      i = j + 1
  else if text!i = "}"
    if i + 1 < len(text) and text!(i + 1) = "}"
      result = result < "}"
      i = i + 2
    else
      return null
  else
    result = result < text!i
    i = i + 1

result
```

### sheet

```
= spreadsheet with circular dependency detection
) cells with num, sum, max dependencies
input_map = input
result = {}

visited = {}
in_progress = {}

helper(name) =
  if result!name != null
    return result!name
  if in_progress!name = true
    return "loop"
  if input_map!name = null
    result!name = 0
    return 0
  
  in_progress!name = true
  cell = input_map!name
  kind = cell!0
  
  if kind = "num"
    result!name = cell!1
  else if kind = "sum"
    names = cell!1
    total = 0
    for n in names
      val = helper(n)
      if val = "loop"
        result!name = "loop"
        in_progress!name = false
        return "loop"
      total = total + val
    result!name = total
  else if kind = "max"
    names = cell!1
    vals = []
    for n in names
      val = helper(n)
      if val = "loop"
        result!name = "loop"
        in_progress!name = false
        return "loop"
      push(vals, val)
    result!name = max(vals)
  
  in_progress!name = false
  return result!name

for name in keys(input_map)
  helper(name)

result
```

### runoff

```
= runoff voting
names = input!"names"
ballots = input!"ballots"

standing = {}
for n in names
  standing!n = true

winner = null
rounds = 0
out_order = []

while len(keys(standing)) > 1
  votes = {}
  total_votes = 0
  
  for ballot in ballots
    count = ballot!0
    choices = ballot!1
    for c in choices
      if standing!c = true
        votes!c = votes!c % 0 + count
        total_votes = total_votes + count
        break
  
  for name in keys(votes)
    if votes!name > total_votes / 2
      winner = name
      rounds = rounds + 1
      return { "winner": winner, "rounds": rounds, "out": out_order }
  
  min_votes = min(values(votes))
  candidates = []
  for name in keys(votes)
    if votes!name = min_votes
      push(candidates, name)
  
  to_remove = max(candidates)
  standing!to_remove = false
  push(out_order, to_remove)
  rounds = rounds + 1

for n in keys(standing)
  if standing!n = true
    winner = n

rounds = 1
{ "winner": winner, "rounds": rounds, "out": out_order }
```

### cursor

```
= text editing with cursor
keys = input

text = ""
cursor = 0

for key in keys
  if len(key) = 1 and key != " "
    insert(text, cursor, key)
    cursor = cursor + 1
  else if key = "left"
    cursor = max(0, cursor - 1)
  else if key = "right"
    cursor = min(len(text), cursor + 1)
  else if key = "home"
    cursor = 0
  else if key = "end"
    cursor = len(text)
  else if key = "back"
    if cursor > 0
      remove(text, cursor - 1)
      cursor = cursor - 1
  else if key = "del"
    if cursor < len(text)
      remove(text, cursor)
  else if key = "word"
    while cursor > 0 and text!(cursor - 1) = " "
      cursor = cursor - 1
    while cursor > 0 and text!(cursor - 1) != " "
      cursor = cursor - 1

result = text!(0, cursor) < "|" < text!(cursor)
result
```

### tennis

```
= tennis scoring
points_text = input

a_games = 0
b_games = 0
a_points = 0
b_points = 0
set_over = false
winner = null

for point in points_text
  if set_over
    break
  
  if point = "A"
    a_points = a_points + 1
  else
    b_points = b_points + 1
  
  if a_games = 6 and b_games = 6
    if a_points >= 7 and a_points - b_points >= 2
      winner = "A"
      set_over = true
    else if b_points >= 7 and b_points - a_points >= 2
      winner = "B"
      set_over = true
  else
    if a_points >= 4 and a_points - b_points >= 2
      a_games = a_games + 1
      a_points = 0
      b_points = 0
    else if b_points >= 4 and b_points - a_points >= 2
      b_games = b_games + 1
      a_points = 0
      b_points = 0
    
    if a_games >= 6 and a_games - b_games >= 2
      winner = "A"
      set_over = true
    else if b_games >= 6 and b_games - a_games >= 2
      winner = "B"
      set_over = true
    else if a_games = 6 and b_games = 6
      a_points = 0
      b_points = 0

if set_over
  current_points = ""
else
  if a_games = 6 and b_games = 6
    current_points = str(a_points) < "-" < str(b_points)
  else
    point_names = ["0", "15", "30", "40"]
    if a_points < 4 and b_points < 4
      current_points = point_names!a_points < "-" < point_names!b_points
    else if a_points >= 3 and b_points >= 3
      if a_points = b_points
        current_points = "deuce"
      else if a_points > b_points
        current_points = "ad A"
      else
        current_points = "ad B"
    else
      current_points = point_names!min(a_points, 3) < "-" < point_names!min(b_points, 3)

{ "games": [a_games, b_games], "points": current_points, "winner": winner }
```

### dice

```
= dice scoring game
throws = input

scores = []
total = 0

for throw in throws
  counts = {}
  for die in throw
    counts!die = counts!die % 0 + 1
  
  if len(counts) = 6
    score = 1500
  else
    score = 0
    for num in keys(counts)
      count = counts!num
      if count >= 3
        if num = 1
          base = 1000
        else
          base = 100 * num
        score = score + base
        if count >= 4
          score = score + base
        if count >= 5
          score = score + base
        if count = 6
          score = score + base
      else if num = 1
        score = score + 100 * count
      else if num = 5
        score = score + 50 * count
  
  push(scores, score)
  
  if score = 0
    total = total / 2
  else
    total = total + score
  
  if total >= 2000
    break

{ "scores": scores, "total": total }
```

### lift

```
= lift scheduling
at = input!"at"
stops = input!"stops"

order = []
times = []
empty = 0

for person in range(len(stops))
  times!person = null

people_left = {}
for i in range(len(stops))
  people_left!i = true

current = at
carrying = null

while len(people_left) > 0
  best = null
  best_dist = null
  
  for person in keys(people_left)
    from = stops!person!0
    dist = max(from, current) - min(from, current)
    if best = null or dist < best_dist or (dist = best_dist and from < stops!best!0) or (dist = best_dist and from = stops!best!0 and person < best)
      best = person
      best_dist = dist
  
  from = stops!best!0
  to = stops!best!1
  
  empty = empty + max(from, current) - min(from, current)
  current = from
  current = current + 2
  
  current = to
  current = current + 2
  
  times!best = current
  push(order, best)
  remove(people_left, best)

{ "order": order, "times": times, "empty": empty }
```

### versions

```
= version comparison
have = input!"have"
min_version = input!"min"

parse_version(v) =
  parts = split(v, "-")
  nums_text = parts!0
  tag = ""
  if len(parts) > 1
    tag = parts!1
  
  nums = []
  for n in split(nums_text, ".")
    push(nums, int(n))
  
  while len(nums) < 4
    push(nums, 0)
  
  return [nums, tag]

compare_versions(a, b) =
  for i in range(4)
    if a!0!i < b!0!i
      return -1
    else if a!0!i > b!0!i
      return 1
  
  if a!1 = "" and b!1 != ""
    return 1
  else if a!1 != "" and b!1 = ""
    return -1
  else if a!1 < b!1
    return -1
  else if a!1 > b!1
    return 1
  
  return 0

parsed = map(have, parse_version)
min_parsed = parse_version(min_version)

sorted_indices = []
for i in range(len(have))
  push(sorted_indices, i)

sorted_indices = sort(sorted_indices, fn(i) parsed!i)

sorted_versions = map(sorted_indices, fn(i) have!i)

best = null
for v in have
  pv = parse_version(v)
  if pv!1 = "" and compare_versions(pv, min_parsed) >= 0
    if best = null or compare_versions(pv, parse_version(best)) > 0
      best = v

{ "sorted": sorted_versions, "best": best }
```

### stack

```
= block stacking
width = input!"width"
boxes = input!"boxes"

heights = []
for i in range(width)
  push(heights, 0)

skipped = 0
bad = 0

for box in boxes
  col = box!0
  wide = box!1
  high = box!2
  
  if col + wide > width
    skipped = skipped + 1
    continue
  
  max_h = 0
  min_h = 0
  for c in range(col, col + wide)
    if heights!c > max_h
      max_h = heights!c
    if c = col or heights!c < min_h
      min_h = heights!c
  
  if max_h = min_h
    for c in range(col, col + wide)
      heights!c = max_h + high
  else
    bad = bad + 1
    if len(heights) > 0
      last_max = 0
      for h in heights
        if h > last_max
          last_max = h
      for c in range(width)
        if heights!c = last_max
          heights!c = heights!c - 0

{ "heights": heights, "skipped": skipped, "bad": bad }
```

### tax

```
= income tax with loss carryover
bands = input!"bands"
incomes = input!"incomes"

taxes = []
loss = 0

for income in incomes
  if income < 0
    loss = loss - income
  else
    offset = min(income, loss)
    income = income - offset
    loss = loss - offset
    
    tax = 0
    prev_up_to = 0
    
    for band in bands
      up_to = band!0
      percent = band!1
      
      if up_to = null
        taxable = income
      else
        taxable = min(income, up_to - prev_up_to)
      
      tax = tax + taxable * percent / 100
      income = income - taxable
      
      if up_to != null
        prev_up_to = up_to
    
    push(taxes, tax)

{ "taxes": taxes, "loss": loss }
```

### regions

```
= connected regions on map
grid = input

rows = len(grid)
cols = len(grid!0)

visited = {}
regions_list = []

for r in range(rows)
  for c in range(cols)
    cell = grid!r!c
    if cell != "." and visited!str([r, c]) != true
      letter = cell
      size = 0
      touches = {}
      queue = []
      push(queue, [r, c])
      visited!str([r, c]) = true
      
      while len(queue) > 0
        cr = queue!0!0
        cc = queue!0!1
        remove(queue, 0)
        size = size + 1
        
        for dr in [-1, 0, 1]
          for dc in [-1, 0, 1]
            if (dr = 0 and dc != 0) or (dr != 0 and dc = 0)
              nr = cr + dr
              nc = cc + dc
              if nr >= 0 and nr < rows and nc >= 0 and nc < cols
                neighbor = grid!nr!nc
                if neighbor != "."
                  if neighbor != letter
                    touches!neighbor = true
                  else if visited!str([nr, nc]) != true
                    visited!str([nr, nc]) = true
                    push(queue, [nr, nc])
      
      if size >= 2
        push(regions_list, [letter, size, len(keys(touches))])

regions_list = sort(regions_list, fn(x) x!1)

regions_list
```

### words

```
= number to words
num = input

if num = 0
  return "zero"

negative = num < 0
if negative
  num = 0 - num

ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

hundreds_text = num / 100
num = num % 100

result = ""

if hundreds_text > 0
  result = ones!hundreds_text < " hundred"

if num > 0
  if result != ""
    result = result < " and "
  
  tens_digit = num / 10
  ones_digit = num % 10
  
  if num < 20
    result = result < ones!num
  else
    result = result < tens!tens_digit
    if ones_digit > 0
      result = result < "-" < ones!ones_digit

thousands = input / 1000
hundreds = (input % 1000) / 100
tens_ones = input % 100

result = ""

if thousands > 0
  for i in range(thousands)
    result = result < ones!i
  if hundreds > 0 or tens_ones > 0
    result = result < " thousand"
    if hundreds > 0
      result = result < ", "

if hundreds > 0
  result = result < ones!hundreds < " hundred"
  if tens_ones > 0
    result = result < " and "

if tens_ones > 0
  if tens_ones < 20
    result = result < ones!tens_ones
  else
    result = result < tens!(tens_ones / 10)
    if tens_ones % 10 > 0
      result = result < "-" < ones!(tens_ones % 10)

if negative
  result = "minus " < result

result
```

### install

```
= package installation with dependency resolution
needs = input!"needs"
ask = input!"ask"

installed = []
failed = []

helper(pkg, visiting) =
  if find(installed, pkg) >= 0
    return true
  
  if visiting!pkg = true
    return false
  
  if needs!pkg = null
    push(failed, pkg)
    return false
  
  visiting!pkg = true
  
  for dep in needs!pkg
    if not helper(dep, visiting)
      return false
  
  visiting!pkg = false
  push(installed, pkg)
  return true

for pkg in ask
  if find(installed, pkg) < 0
    visiting = {}
    if not helper(pkg, visiting)
      push(failed, pkg)

{ "installed": installed, "failed": failed }
```

### poker

```
= poker hand ranking
hands = input

ranks_order = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"]

classify_hand(hand) =
  ranks = map(hand, fn(c) c!0)
  suits = map(hand, fn(c) c!1)
  
  rank_counts = {}
  for r in ranks
    rank_counts!r = rank_counts!r % 0 + 1
  
  counts = sort(values(rank_counts))
  
  is_flush = len(unique(suits)) = 1
  
  is_straight = false
  sorted_ranks = sort(ranks, fn(x) find(ranks_order, x))
  
  return { "kind": "", "high": 0 }

kinds = []
for hand in hands
  kind = classify_hand(hand)
  push(kinds, kind)

{ "kinds": kinds, "best": 0 }
```

### csv

```
= CSV parsing with quoted fields
text = input

lines_raw = split(text, "\n")
lines = []
for line in lines_raw
  if line != ""
    push(lines, line)

result = []
expected_fields = null

i = 0
while i < len(lines)
  line = lines!i
  fields = []
  field = ""
  in_quotes = false
  
  for ch in line
    if in_quotes
      if ch = "\""
        if j + 1 < len(line) and line!(j + 1) = "\""
          field = field < "\""
        else
          in_quotes = false
      else
        field = field < ch
    else
      if ch = "\""
        in_quotes = true
      else if ch = ","
        push(fields, field)
        field = ""
      else
        field = field < ch
  
  if in_quotes
    return null
  
  push(fields, field)
  
  if expected_fields = null
    expected_fields = len(fields)
  else if len(fields) != expected_fields
    return null
  
  push(result, fields)
  i = i + 1

result
```

### packer

```
= text packing with repeats
text = input

packed = ""
saved = len(text)

i = 0
while i < len(text)
  best_len = 0
  best_count = 0
  
  for plen in [1, 2, 3]
    if i + plen <= len(text)
      piece = text!(i, i + plen)
      count = 1
      j = i + plen
      while j + plen <= len(text) and text!(j, j + plen) = piece
        count = count + 1
        j = j + plen
      
      covered = plen * count
      if covered >= 4 and (covered > best_len * best_count or (covered = best_len * best_count and plen < best_len))
        best_len = plen
        best_count = count
  
  if best_count > 0
    piece = text!(i, i + best_len)
    packed = packed < "(" < piece < str(best_count) < ")"
    i = i + best_len * best_count
  else
    packed = packed < text!i
    i = i + 1

{ "packed": packed, "saved": len(text) - len(packed) }
```

### recipe

```
= recipe crafting with requirements
store = input!"store"
rules = input!"rules"
want = input!"want"

thing = want!0
count = want!1

runs = {}
missing = {}

helper(thing, count) =
  have = store!thing % 0
  need = max(0, count - have)
  
  if need = 0
    return
  
  if rules!thing = null
    missing!thing = missing!thing % 0 + need
    store!thing = store!thing % 0 + need
    return
  
  rule = rules!thing
  makes = rule!"makes"
  from = rule!"from"
  
  times = (need + makes - 1) / makes
  runs!thing = runs!thing % 0 + times
  
  for dep in keys(from)
    amount = from!dep * times
    helper(dep, amount)
  
  produced = makes * times
  store!thing = store!thing % 0 + produced - count

for dep in sort(keys(rules!thing!"from" % {}))
  amount = rules!thing!"from"!dep % 0 * ((want!1 + rules!thing!"makes" - 1) / rules!thing!"makes")
  helper(dep, amount)

helper(thing, count)

{ "runs": runs, "missing": missing }
```

### shifts

```
= shift pay calculation
shifts = input

pay_list = []
total_minutes = 0

for shift in shifts
  start_str = shift!0
  end_str = shift!1
  
  start_min = minutes(start_str)
  end_min = minutes(end_str)
  
  if end_min <= start_min
    end_min = end_min + 24 * 60
  
  shift_len = end_min - start_min
  
  unpaid = 0
  if shift_len > 6 * 60
    unpaid = 30
  
  paid_len = shift_len - unpaid
  
  pay = 0
  
  current = start_min
  end = end_min
  
  while current < end
    if current >= 22 * 60 or current < 6 * 60
      pay = pay + 2
    else
      pay = pay + 1
    
    current = current + 1
  
  if paid_len > 8 * 60
    overtime_minutes = paid_len - 8 * 60
    pay = pay + overtime_minutes
  
  push(pay_list, pay)
  total_minutes = total_minutes + paid_len

hours = total_minutes / 60
minutes_left = total_minutes % 60
time_str = str(hours) < ":" < pad(minutes_left, 2, " ")

{ "pay": pay_list, "total": time_str }
```