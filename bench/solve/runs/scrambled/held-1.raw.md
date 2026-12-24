### vending
```
= vending machine

xs = input
stock = xs!"stock"
events = xs!"events"

sold = []
refused = 0
credit = 0
paid = 0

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

return {"sold": sold, "refused": refused, "paid": paid, "credit": credit}
```

### library
```
= library system

xs = input
refused = []
fines_map = {}
out_map = {}
readers = {}

for i in range(len(xs))
  entry = xs!i
  day = entry!0
  kind = entry!1
  who = entry!2
  title = entry!3
  
  if kind = "borrow"
    can_borrow = true
    if out_map!title != null
      can_borrow = false
    else if readers!who = null
      readers!who = []
    else if len(readers!who) >= 2
      can_borrow = false
    else
      reader_books = readers!who
      for book_info in reader_books
        borrow_day = book_info!0
        if day - borrow_day > 14
          can_borrow = false
    
    if can_borrow
      if readers!who = null
        readers!who = []
      push(readers!who, [day, title])
      out_map!title = [day, who]
    else
      push(refused, i)
  else
    if readers!who = null or find(readers!who, [day, title], \x x!1 = title) = -1
      push(refused, i)
    else
      reader_books = readers!who
      idx = find(reader_books, [day, title], \x x!1 = title)
      borrow_day = reader_books!idx!0
      remove(reader_books, idx)
      
      fine = day - borrow_day - 14
      if fine > 0
        fine = min(fine, 10)
        if fines_map!who = null
          fines_map!who = fine
        else
          fines_map!who = fines_map!who + fine
      
      remove(out_map, title)

out_list = sort(keys(out_map))
fines_list = []
for who in sort(keys(fines_map))
  push(fines_list, [who, fines_map!who])

return {"refused": refused, "fines": fines_list, "out": out_list}
```

### limiter
```
= rate limiter

xs = input
limit = xs!"limit"
window = xs!"window"
calls = xs!"calls"

let_through = []
refused_count = {}
allowed_count = {}

for call in calls
  second = call!0
  user = call!1
  
  if allowed_count!user = null
    allowed_count!user = 0
  if refused_count!user = null
    refused_count!user = 0
  
  window_start = second - window
  user_allowed = allowed_count!user
  
  if user_allowed < limit
    push(let_through, true)
    allowed_count!user = allowed_count!user + 1
  else
    push(let_through, false)
    refused_count!user = refused_count!user + 1

worst = null
max_refused = 0
for user in sort(keys(refused_count))
  if refused_count!user > max_refused
    max_refused = refused_count!user
    worst = user

if max_refused = 0
  worst = null

return {"let": let_through, "worst": worst}
```

### robot
```
= robot simulation

xs = input
rows = xs!"rows"
program = xs!"program"

row = -1
col = -1
facing = 0

for r in range(len(rows))
  for c in range(len(rows!r))
    if rows!r!c = "S"
      row = r
      col = c

bumps = 0
seen = {}
seen!str([row, col]) = true

dirs = [[(-1, 0), "up"], [(0, 1), "right"], [(1, 0), "down"], [(0, -1), "left"]]
dir_map = {"up": 0, "right": 1, "down": 2, "left": 3}

i = 0
while i < len(program)
  ch = program!i
  if ch = "F"
    dr = dirs!facing!0!0
    dc = dirs!facing!0!1
    new_row = row + dr
    new_col = col + dc
    if new_row >= 0 and new_row < len(rows) and new_col >= 0 and new_col < len(rows!0) and rows!new_row!new_col != "#"
      row = new_row
      col = new_col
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
    num = int(program!range(i, j))
    letter = program!j
    for _ in range(num)
      if letter = "F"
        dr = dirs!facing!0!0
        dc = dirs!facing!0!1
        new_row = row + dr
        new_col = col + dc
        if new_row >= 0 and new_row < len(rows) and new_col >= 0 and new_col < len(rows!0) and rows!new_row!new_col != "#"
          row = new_row
          col = new_col
          seen!str([row, col]) = true
        else
          bumps = bumps + 1
      else if letter = "L"
        facing = (facing - 1 + 4) % 4
      else if letter = "R"
        facing = (facing + 1) % 4
    i = j + 1
  else
    i = i + 1

facing_name = ["up", "right", "down", "left"]!facing
return {"at": [row, col], "facing": facing_name, "bumps": bumps, "seen": len(keys(seen))}
```

### rooms
```
= rooms booking

xs = input
plan = []
rejected = []
thrown = []

for booking in xs
  name = booking!0
  start = booking!1
  end = booking!2
  rank = booking!3
  
  if end <= start
    push(rejected, name)
  else
    overlaps = []
    for planned in plan
      p_start = planned!1
      p_end = planned!2
      if not (end <= p_start or start >= p_end)
        push(overlaps, planned)
    
    if len(overlaps) = 0
      push(plan, [name, start, end])
    else
      can_add = true
      for overlap in overlaps
        if overlap!3 <= rank
          push(thrown, overlap)
        else
          can_add = false
      
      if can_add
        for overlap in overlaps
          remove(plan, find(plan, overlap, \x x = overlap))
        push(plan, [name, start, end, rank])
      else
        push(rejected, name)

plan_out = []
for p in sort(plan, \x x!1)
  push(plan_out, [p!0, p!1, p!2])

return {"plan": plan_out, "rejected": rejected, "thrown": thrown}
```

### monthly
```
= monthly payments

xs = input
start_date = xs!"start"
times = xs!"times"
every = xs!"every"

start_year = start_date!0
start_month = start_date!1
start_day = start_date!2

result = []

for i in range(times)
  year = start_year
  month = start_month + i * every
  
  while month > 12
    year = year + 1
    month = month - 12
  
  day = start_day
  max_day = monthdays(year, month)
  if day > max_day
    day = max_day
  
  date_num = days([year, month, day])
  wd = weekday(date_num)
  
  if wd = 6 or wd = 7
    next_monday = date_num + (8 - wd) % 7
    prev_friday = date_num - (wd - 5) % 7
    
    next_ymd = ymd(next_monday)
    prev_ymd = ymd(prev_friday)
    
    if next_ymd!1 != month
      date_num = prev_friday
    else
      date_num = next_monday
  
  push(result, ymd(date_num))

return result
```

### template
```
= template substitution

xs = input
text = xs!"text"
values = xs!"values"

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
      
      if j >= len(text)
        return null
      
      tag = text!range(i + 1, j)
      
      pipe = find(tag, "|", \x x)
      if pipe >= 0
        name = tag!range(0, pipe)
        other = tag!range(pipe + 1)
        value = values!name
        if value = null or value = ""
          result = result < other
        else
          result = result < value
      else
        value = values!tag
        if value = null
          result = result < "?"
        else
          result = result < value
      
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

return result
```

### sheet
```
= spreadsheet evaluation

xs = input
result = {}
visited = {}
in_progress = {}

helper compute(name)
  if result!name != null
    return result!name
  
  if in_progress!name = true
    return "loop"
  
  cell = xs!name
  if cell = null
    result!name = 0
    return 0
  
  in_progress!name = true
  
  kind = cell!0
  if kind = "num"
    value = cell!1
    result!name = value
  else if kind = "sum"
    names = cell!1
    total = 0
    has_loop = false
    for n in names
      v = compute(n)
      if v = "loop"
        has_loop = true
      else
        total = total + v
    if has_loop
      result!name = "loop"
    else
      result!name = total
  else if kind = "max"
    names = cell!1
    max_v = -999999
    has_loop = false
    for n in names
      v = compute(n)
      if v = "loop"
        has_loop = true
      else if v > max_v
        max_v = v
    if has_loop
      result!name = "loop"
    else
      result!name = max_v
  
  in_progress!name = false
  return result!name

for name in keys(xs)
  compute(name)

return result
```

### runoff
```
= runoff voting

xs = input
names = xs!"names"
ballots = xs!"ballots"

standing = {}
for name in names
  standing!name = true

out = []
winner = null
rounds = 0

while true
  rounds = rounds + 1
  votes = {}
  total = 0
  
  for ballot in ballots
    count = ballot!0
    choices = ballot!1
    for choice in choices
      if standing!choice = true
        votes!choice = (votes!choice) + count
        total = total + count
        break
  
  standing_names = []
  for name in keys(standing)
    if standing!name
      push(standing_names, name)
  
  if len(standing_names) = 1
    winner = standing_names!0
    break
  
  max_votes = max(values(votes))
  
  for name in standing_names
    if votes!name > total / 2
      winner = name
      break
  
  if winner != null
    break
  
  min_votes = min(values(votes))
  to_remove = null
  for name in reverse(sort(standing_names))
    if votes!name = min_votes
      to_remove = name
      break
  
  standing!to_remove = false
  push(out, to_remove)

return {"winner": winner, "rounds": rounds, "out": out}
```

### cursor
```
= text cursor editing

xs = input
text = ""
cursor = 0

for key in xs
  if len(key) = 1
    text = text!range(0, cursor) < key < text!range(cursor)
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
      text = text!range(0, cursor - 1) < text!range(cursor)
      cursor = cursor - 1
  else if key = "del"
    if cursor < len(text)
      text = text!range(0, cursor) < text!range(cursor + 1)
  else if key = "word"
    before = text!range(0, cursor)
    while cursor > 0 and text!(cursor - 1) = " "
      cursor = cursor - 1
    while cursor > 0 and text!(cursor - 1) != " "
      cursor = cursor - 1
    text = text!range(0, cursor) < text!range(len(before))

result = text!range(0, cursor) < "|" < text!range(cursor)
return result
```

### tennis
```
= tennis scoring

xs = input
a_games = 0
b_games = 0
a_points = 0
b_points = 0
points_str = "0"
winner = null
tiebreak = false

for point in xs
  if winner != null
    break
  
  if point = "A"
    a_points = a_points + 1
  else
    b_points = b_points + 1
  
  game_won = false
  if a_points >= 4 and a_points - b_points >= 2
    a_games = a_games + 1
    game_won = true
  else if b_points >= 4 and b_points - a_points >= 2
    b_games = b_games + 1
    game_won = true
  
  if game_won
    a_points = 0
    b_points = 0
    
    if a_games >= 6 and a_games - b_games >= 2
      winner = "A"
    else if b_games >= 6 and b_games - a_games >= 2
      winner = "B"
    else if a_games = 6 and b_games = 6
      tiebreak = true
    
    if winner != null
      points_str = ""
  else
    if tiebreak
      points_str = str(a_points) < "-" < str(b_points)
    else
      points_map = ["0", "15", "30", "40"]
      if a_points < 3
        a_str = points_map!a_points
      else
        a_str = "40"
      if b_points < 3
        b_str = points_map!b_points
      else
        b_str = "40"
      
      if a_points < 3 or b_points < 3
        points_str = a_str < "-" < b_str
      else if a_points = b_points
        points_str = "deuce"
      else if a_points > b_points
        points_str = "ad A"
      else
        points_str = "ad B"

return {"games": [a_games, b_games], "points": points_str, "winner": winner}
```

### dice
```
= dice scoring

xs = input
scores = []
total = 0

for throw in xs
  counts = {}
  for die in throw
    counts!str(die) = (counts!str(die)) + 1
  
  score = 0
  
  if len(keys(counts)) = 6
    score = 1500
  else
    for num_str in keys(counts)
      num = int(num_str)
      count = counts!num_str
      if count >= 3
        if num = 1
          base = 1000
        else
          base = 100 * num
        
        if count = 3
          score = score + base
        else if count = 4
          score = score + base * 2
        else if count = 5
          score = score + base * 4
        else if count = 6
          score = score + base * 8
      else if num = 1
        score = score + 100 * count
      else if num = 5
        score = score + 50 * count
  
  if score = 0
    total = total / 2
  else
    total = total + score
    if total >= 2000
      push(scores, score)
      break
  
  push(scores, score)

return {"scores": scores, "total": total}
```

### lift
```
= lift simulation

xs = input
current = xs!"at"
stops = xs!"stops"

order = []
times = []
person_times = {}
in_lift = false
at_person = -1
empty = 0

for i in range(len(stops))
  person_times!str(i) = -1

remaining = {}
for i in range(len(stops))
  remaining!str(i) = true

while len(remaining) > 0
  min_dist = 999999
  next_person = -1
  
  for i in keys(remaining)
    if remaining!i = true
      person_i = int(i)
      from_floor = stops!person_i!0
      dist = from_floor - current
      if dist < 0
        dist = -dist
      
      if dist < min_dist or (dist = min_dist and from_floor < stops!next_person!0)
        min_dist = dist
        next_person = person_i
  
  if next_person = -1
    break
  
  from_floor = stops!next_person!0
  to_floor = stops!next_person!1
  
  empty = empty + min_dist
  current = from_floor
  current = current + 2
  
  current = to_floor
  person_times!str(next_person) = current
  
  push(order, next_person)
  remove(remaining, str(next_person))

for i in range(len(stops))
  push(times, person_times!str(i))

return {"order": order, "times": times, "empty": empty}
```

### versions
```
= version comparison

xs = input
have = xs!"have"
min_v = xs!"min"

helper parse_version(v)
  parts = split(v, "-")
  nums_str = split(parts!0, ".")
  nums = []
  for n in nums_str
    push(nums, int(n))
  while len(nums) < 4
    push(nums, 0)
  
  tag = ""
  if len(parts) > 1
    tag = parts!1
  
  return [nums, tag]

helper compare_versions(a, b)
  a_parsed = parse_version(a)
  b_parsed = parse_version(b)
  a_nums = a_parsed!0
  a_tag = a_parsed!1
  b_nums = b_parsed!0
  b_tag = b_parsed!1
  
  for i in range(4)
    if a_nums!i < b_nums!i
      return -1
    else if a_nums!i > b_nums!i
      return 1
  
  if a_tag != "" and b_tag = ""
    return -1
  else if a_tag = "" and b_tag != ""
    return 1
  else if a_tag < b_tag
    return -1
  else if a_tag > b_tag
    return 1
  
  return 0

sorted_vers = sort(have, compare_versions)

best = null
for v in sorted_vers
  if compare_versions(v, min_v) >= 0
    if split(v, "-")!1 = null
      best = v
      break

return {"sorted": sorted_vers, "best": best}
```

### stack
```
= box stacking

xs = input
width = xs!"width"
boxes = xs!"boxes"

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
  else
    max_height = 0
    all_same = true
    for c in range(col, col + wide)
      if heights!c > max_height
        max_height = heights!c
      if heights!c != heights!col
        all_same = false
    
    if not all_same
      bad = bad + 1
      if len(heights) > 0
        h = heights!0
        for c in range(len(heights))
          heights!c = h
    else
      for c in range(col, col + wide)
        heights!c = max_height + high

return {"heights": heights, "skipped": skipped, "bad": bad}
```

### tax
```
= tax calculation

xs = input
bands = xs!"bands"
incomes = xs!"incomes"

taxes = []
loss = 0

for income in incomes
  if income < 0
    loss = loss - income
    push(taxes, 0)
  else
    tax = 0
    remaining = income
    loss_used = min(loss, remaining)
    remaining = remaining - loss_used
    loss = loss - loss_used
    
    prev = 0
    for band in bands
      threshold = band!0
      rate = band!1
      
      if threshold = null
        tax = tax + remaining * rate / 100
        remaining = 0
      else
        if remaining > 0
          taxable = min(remaining, threshold - prev)
          tax = tax + taxable * rate / 100
          remaining = remaining - taxable
          prev = threshold
    
    push(taxes, tax)

return {"taxes": taxes, "loss": loss}
```

### regions
```
= region mapping

xs = input
rows = xs
h = len(rows)
w = len(rows!0)

visited = {}
regions_list = []

helper bfs(start_r, start_c, letter)
  queue = [[start_r, start_c]]
  size = 0
  touches = {}
  
  while len(queue) > 0
    r = queue!0!0
    c = queue!0!1
    shift(queue)
    
    key = str([r, c])
    if visited!key = true
      continue
    
    visited!key = true
    if rows!r!c != letter
      continue
    
    size = size + 1
    
    for dr, dc in [[-1, 0], [1, 0], [0, -1], [0, 1]]
      nr = r + dr
      nc = c + dc
      if nr >= 0 and nr < h and nc >= 0 and nc < w
        neighbor_letter = rows!nr!nc
        if neighbor_letter != letter and neighbor_letter != "."
          touches!neighbor_letter = true
        if neighbor_letter = letter and visited!str([nr, nc]) != true
          push(queue, [nr, nc])
  
  return [size, len(keys(touches))]

for r in range(h)
  for c in range(w)
    letter = rows!r!c
    if letter != "." and visited!str([r, c]) != true
      result = bfs(r, c, letter)
      size = result!0
      touches = result!1
      if size >= 2
        push(regions_list, [letter, size, touches])

regions_list = sort(regions_list, \x [-x!1, x!0])
return regions_list
```

### words
```
= number to words

n = input

if n = 0
  return "zero"

if n < 0
  return "minus " < words(-n)

ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

result = ""

thousands = n / 1000
n = n % 1000

if thousands > 0
  result = result < ones!thousands < " thousand"
  if n > 0
    result = result < ", "

hundreds = n / 100
n = n % 100

if hundreds > 0
  result = result < ones!hundreds < " hundred"
  if n > 0
    result = result < " and "

if n >= 20
  t = n / 10
  u = n % 10
  result = result < tens!t
  if u > 0
    result = result < "-" < ones!u
else if n >= 10
  result = result < teens!(n - 10)
else if n > 0
  result = result < ones!n

return result
```

### install
```
= package installation

xs = input
needs_map = xs!"needs"
ask = xs!"ask"

installed = []
failed = []
in_progress = {}

helper can_install(pkg, path)
  if pkg = null or needs_map!pkg = null
    return false
  
  if find(path, pkg) >= 0
    return false
  
  return true

helper install_pkg(pkg, path)
  if find(installed, pkg) >= 0
    return true
  
  if find(path, pkg) >= 0
    return false
  
  if needs_map!pkg = null
    return false
  
  new_path = path < [pkg]
  
  deps = needs_map!pkg
  for dep in deps
    if find(installed, dep) = -1
      if not install_pkg(dep, new_path)
        return false
  
  push(installed, pkg)
  return true

for pkg in ask
  if find(installed, pkg) = -1
    if not install_pkg(pkg, [])
      push(failed, pkg)

return {"installed": installed, "failed": failed}
```

### poker
```
= poker hand ranking

xs = input

helper card_rank(c)
  r = c!0
  ranks = "23456789TJQKA"
  return find(ranks, r)

helper card_suit(c)
  return c!1

helper is_flush(hand)
  s = card_suit(hand!0)
  for i in range(1, 5)
    if card_suit(hand!i) != s
      return false
  return true

helper is_straight(hand)
  ranks = []
  for c in hand
    push(ranks, card_rank(c))
  ranks = sort(ranks)
  
  if ranks = [0, 1, 2, 3, 12]
    return true
  
  for i in range(4)
    if ranks!(i + 1) - ranks!i != 1
      return false
  return true

helper rank_hand(hand)
  sf = is_straight(hand) and is_flush(hand)
  fl = is_flush(hand)
  st = is_straight(hand)
  
  ranks = map(hand, card_rank)
  rank_counts = {}
  for r in ranks
    rank_counts!str(r) = (rank_counts!str(r)) + 1
  
  counts = sort(values(rank_counts))
  
  if sf
    return 8
  else if counts = [1, 4]
    return 7
  else if counts = [2, 3]
    return 6
  else if fl
    return 5
  else if st
    return 4
  else if counts = [1, 1, 3]
    return 3
  else if counts = [1, 2, 2]
    return 2
  else if counts = [1, 1, 1, 2]
    return 1
  else
    return 0

kinds = []
for hand in xs
  kind_rank = rank_hand(hand)
  kinds_names = ["high", "pair", "two pair", "three", "straight", "flush", "full house", "four", "straight flush"]
  push(kinds, kinds_names!kind_rank)

best_idx = 0
best_rank = -1
for i in range(len(xs))
  if rank_hand(xs!i) > best_rank
    best_rank = rank_hand(xs!i)
    best_idx = i

return {"kinds": kinds, "best": best_idx}
```

### csv
```
= CSV parsing

xs = input
lines = split(xs, "\n")
result = []
expected_fields = -1

for line in lines
  if line = ""
    continue
  
  fields = []
  i = 0
  
  while i < len(line)
    if line!i = "\""
      i = i + 1
      field = ""
      while i < len(line)
        if line!i = "\""
          if i + 1 < len(line) and line!(i + 1) = "\""
            field = field < "\""
            i = i + 2
          else
            i = i + 1
            break
        else
          field = field < line!i
          i = i + 1
      
      if i > len(line)
        return null
      
      push(fields, field)
      
      if i < len(line) and line!i != ","
        return null
      if i < len(line)
        i = i + 1
    else
      j = i
      while j < len(line) and line!j != ","
        j = j + 1
      field = trim(line!range(i, j))
      push(fields, field)
      i = j + 1
  
  if expected_fields = -1
    expected_fields = len(fields)
  else if len(fields) != expected_fields
    return null
  
  push(result, fields)

return result
```

### packer
```
= text packing

xs = input
packed = ""
saved = 0
i = 0

while i < len(xs)
  best_saving = 0
  best_len = 1
  
  for plen in [1, 2, 3]
    if i + plen > len(xs)
      continue
    
    piece = xs!range(i, i + plen)
    count = 1
    j = i + plen
    
    while j + plen <= len(xs) and xs!range(j, j + plen) = piece
      count = count + 1
      j = j + plen
    
    total_len = count * plen
    
    if total_len >= 4
      packed_len = len(str(piece)) + len(str(count)) + 2
      saving = total_len - packed_len
      if saving > best_saving
        best_saving = saving
        best_len = plen
  
  if best_saving > 0
    plen = best_len
    piece = xs!range(i, i + plen)
    count = 1
    j = i + plen
    while j + plen <= len(xs) and xs!range(j, j + plen) = piece
      count = count + 1
      j = j + plen
    
    packed = packed < "(" < piece < str(count) < ")"
    saved = saved + best_saving
    i = i + count * plen
  else
    packed = packed < xs!i
    i = i + 1

return {"packed": packed, "saved": saved}
```

### recipe
```
= recipe calculation

xs = input
store = xs!"store"
rules = xs!"rules"
want = xs!"want"

thing = want!0
count = want!1

runs = {}
missing = {}

helper make(thing, need)
  if thing = null or rules!thing = null
    if missing!thing = null
      missing!thing = need
    else
      missing!thing = missing!thing + need
    return
  
  have = store!thing
  if have = null
    have = 0
  
  if have >= need
    store!thing = have - need
    return
  
  need = need - have
  store!thing = 0
  
  rule = rules!thing
  makes = rule!"makes"
  from = rule!"from"
  
  times = (need + makes - 1) / makes
  
  if runs!thing = null
    runs!thing = times
  else
    runs!thing = runs!thing + times
  
  for ingredient in sort(keys(from))
    amount = from!ingredient
    make(ingredient, amount * times)
  
  made = makes * times
  store!thing = store!thing + made - need

make(thing, count)

return {"runs": runs, "missing": missing}
```

### shifts
```
= shift pay calculation

xs = input
pays = []
total_minutes = 0

for shift in xs
  start_str = shift!0
  end_str = shift!1
  
  start_min = minutes(start_str)
  end_min = minutes(end_str)
  
  if end_min <= start_min
    end_min = end_min + 24 * 60
  
  total_shift_min = end_min - start_min
  
  unpaid = 0
  if total_shift_min > 6 * 60
    unpaid = 30
  
  paid_min = total_shift_min - unpaid
  
  pay = 0
  night_start = 22 * 60
  night_end = 6 * 60
  
  for m in range(paid_min)
    actual_min = start_min + unpaid + m
    if actual_min >= 24 * 60
      actual_min = actual_min - 24 * 60
    
    is_night = false
    if actual_min >= night_start or actual_min < night_end
      is_night = true
    
    if m < 480
      if is_night
        pay = pay + 2
      else
        pay = pay + 1
    else
      if is_night
        pay = pay + 3
      else
        pay = pay + 2
  
  push(pays, pay)
  total_minutes = total_minutes + paid_min

hours = total_minutes / 60
mins = total_minutes % 60
time_str = str(hours) < ":" < pad(mins, 2, " ")

return {"pay": pays, "total": time_str}
```