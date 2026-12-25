### vending
```
= vending machine
stock   = input!("stock")
events  = input!("events")
credit  = 0
sold    = []
refused = 0

, event in events
  kind   = event!0
  if kind = "coin"
    value = event!1
    if value in [1, 2, 5, 10]
      credit = credit + value
    else
      refused = refused + 1
  else if kind = "pick"
    item   = event!1
    if item in keys(stock)
      info   = stock!item
      count  = info!0
      price  = info!1
      if count > 0
        if credit >= price
          info!0 = count - 1
          credit = credit - price
          push(sold, item)
        else
          refused = refused + 1
      else
        refused = refused + 1
    else
      refused = refused + 1
  else if kind = "back"
    paid   = credit
    credit = 0

{ "sold": sold, "refused": refused, "paid": paid, "credit": credit }
```

### library
```
= library system
events  = input
refused = []
fines   = {}
out     = {}
readers = {}

, (day, kind, who, title) in events (i)
  if kind = "borrow"
    allow = true
    if title in out
      allow = false
    else if who in keys(readers)
      books = readers!who
      if len(books) >= 2
        allow = false
      else
        , (t, d) in books
          if day - d > 14
            allow = false
    if allow
      out!title = [who, day]
      if not (who in keys(readers))
        readers!who = []
      push(readers!(who), [title, day])
    else
      push(refused, i)
  else if kind = "return"
    if title in keys(out)
      (borrower, bday) = out!title
      if borrower = who
        fine = max(0, min(10, day - bday - 14))
        if fine > 0
          if not (who in keys(fines))
            fines!who = 0
          fines!who = fines!who + fine
        remove(out, title)
        books = readers!who
        pos = find(books, (t, d) | t = title)
        remove(books, pos)
      else
        push(refused, i)
    else
      push(refused, i)

out_list = sort(keys(out))
fines_list = []
, who in sort(keys(fines))
  push(fines_list, [who, fines!who])

{ "refused": refused, "fines": fines_list, "out": out_list }
```

### limiter
```
= rate limiter
limit = input!("limit")
window = input!("window")
calls = input!("calls")

let_through = []
refused_count = {}

, (second, user) in calls
  if not (user in keys(refused_count))
    refused_count!user = 0

  allowed_time = second - window
  count = 0
  , (s, u) in calls
    if u = user
      if s > allowed_time
        pos = find(let_through, true)
        if pos >= 0
          if s <= second
            count = count + 1

  if count < limit
    push(let_through, true)
  else
    push(let_through, false)
    refused_count!user = refused_count!user + 1

worst = null
max_refused = 0
, user in sort(keys(refused_count))
  if refused_count!user > max_refused
    max_refused = refused_count!user
    worst = user

{ "let": let_through, "worst": worst }
```

### robot
```
= robot movement
rows = input!("rows")
program = input!("program")

row = 0
col = 0
facing = "up"
bumps = 0
seen = {[0, 0]: true}

dirs = {
  "up": [-1, 0],
  "right": [0, 1],
  "down": [1, 0],
  "left": [0, -1]
}

i = 0
, while i < len(program)
  ch = program!i
  if ch = "F"
    (dr, dc) = dirs!facing
    nr = row + dr
    nc = col + dc
    if nr >= 0
      if nr < len(rows)
        if nc >= 0
          if nc < len(rows!0)
            if rows!nr!nc != "#"
              row = nr
              col = nc
              seen!([row, col]) = true
            else
              bumps = bumps + 1
          else
            bumps = bumps + 1
        else
          bumps = bumps + 1
      else
        bumps = bumps + 1
    else
      bumps = bumps + 1
    i = i + 1
  else if ch = "L"
    dirs_list = ["up", "left", "down", "right"]
    pos = find(dirs_list, facing)
    facing = dirs_list!(pos - 1 + 4) % 4
    i = i + 1
  else if ch = "R"
    dirs_list = ["up", "right", "down", "left"]
    pos = find(dirs_list, facing)
    facing = dirs_list!(pos + 1) % 4
    i = i + 1
  else
    num = ""
    , while i < len(program)
      c = program!i
      if isdigit(c)
        num = num < c
        i = i + 1
      else
        break
    count = int(num)
    next_ch = program!i
    , (j) (0, count)
      if next_ch = "F"
        (dr, dc) = dirs!facing
        nr = row + dr
        nc = col + dc
        if nr >= 0
          if nr < len(rows)
            if nc >= 0
              if nc < len(rows!0)
                if rows!nr!nc != "#"
                  row = nr
                  col = nc
                  seen!([row, col]) = true
                else
                  bumps = bumps + 1
              else
                bumps = bumps + 1
            else
              bumps = bumps + 1
          else
            bumps = bumps + 1
        else
          bumps = bumps + 1
      else if next_ch = "L"
        dirs_list = ["up", "left", "down", "right"]
        pos = find(dirs_list, facing)
        facing = dirs_list!(pos - 1 + 4) % 4
      else if next_ch = "R"
        dirs_list = ["up", "right", "down", "left"]
        pos = find(dirs_list, facing)
        facing = dirs_list!(pos + 1) % 4
    i = i + 1

{ "at": [row, col], "facing": facing, "bumps": bumps, "seen": len(seen) }
```

### rooms
```
= room booking system
bookings = input
plan = []
rejected = []
thrown = []

, (name, start, end, rank) in bookings
  if end <= start
    push(rejected, name)
  else
    overlaps = []
    , (pname, pstart, pend) in plan
      if not (end <= pstart)
        if not (start >= pend)
          push(overlaps, [pname, pstart, pend])

    if len(overlaps) = 0
      push(plan, [name, start, end])
    else
      can_add = true
      max_overlap_rank = -1
      , (pname, pstart, pend) in overlaps
        if max_overlap_rank < rank
          max_overlap_rank = rank
        else
          can_add = false
      
      if can_add
        , (pname, pstart, pend) in sort(overlaps, (x) | x!1)
          pos = find(plan, (p) | p!0 = pname)
          if pos >= 0
            remove(plan, pos)
            push(thrown, pname)
        push(plan, [name, start, end])
      else
        push(rejected, name)

plan = sort(plan, (x) | x!1)

{ "plan": plan, "rejected": rejected, "thrown": thrown }
```

### monthly
```
= monthly payment schedule
start = input!("start")
times = input!("times")
every = input!("every")

(syear, smonth, sday) = start
result = []

, (i) (0, times)
  year = syear
  month = smonth + i * every
  while month > 12
    month = month - 12
    year = year + 1
  
  day = sday
  max_day = monthdays(year, month)
  if day > max_day
    day = max_day
  
  date_str = str(year) < "-" < pad(month, 2, "0") < "-" < pad(day, 2, "0")
  wd = weekday(date_str)
  
  if wd = 6
    next_day = day + 2
    next_month = month
    next_year = year
    if next_day > monthdays(year, month)
      next_day = 1
      next_month = month + 1
      if next_month > 12
        next_month = 1
        next_year = year + 1
    day = next_day
    month = next_month
    year = next_year
  else if wd = 7
    prev_day = day - 2
    prev_month = month
    prev_year = year
    if prev_day < 1
      prev_month = month - 1
      if prev_month < 1
        prev_month = 12
        prev_year = year - 1
      prev_day = monthdays(prev_year, prev_month)
    day = prev_day
    month = prev_month
    year = prev_year
  
  push(result, [year, month, day])

result
```

### template
```
= template processor
text = input!("text")
values = input!("values")

result = ""
i = 0

, while i < len(text)
  if text!i = "{"
    if i + 1 < len(text)
      if text!(i + 1) = "{"
        result = result < "{"
        i = i + 2
      else
        j = i + 1
        , while j < len(text)
          if text!j = "}"
            break
          j = j + 1
        
        if j >= len(text)
          return null
        
        tag = text!(i + 1, j)
        pipe_pos = find(tag, "|")
        
        if pipe_pos >= 0
          name = tag!(0, pipe_pos)
          other = tag!(pipe_pos + 1)
        else
          name = tag
          other = null
        
        if name in keys(values)
          val = values!name
          if val = ""
            if other != null
              result = result < other
            else
              result = result < val
          else
            result = result < val
        else
          if other != null
            result = result < other
          else
            result = result < "?"
        
        i = j + 1
    else
      result = result < "{"
      i = i + 1
  else if text!i = "}"
    if i + 1 < len(text)
      if text!(i + 1) = "}"
        result = result < "}"
        i = i + 2
      else
        return null
    else
      return null
  else
    result = result < text!i
    i = i + 1

result
```

### sheet
```
= spreadsheet evaluator
input_map = input
result = {}
loops = {}

fn evaluate(cell, visited)
  if cell in keys(result)
    return result!cell
  
  if cell in keys(visited)
    return "loop"
  
  if not (cell in keys(input_map))
    return 0
  
  visited!cell = true
  spec = input_map!cell
  
  if spec!0 = "num"
    result!cell = spec!1
  else if spec!0 = "sum"
    names = spec!1
    total = 0
    , name in names
      val = evaluate(name, visited)
      if val = "loop"
        result!cell = "loop"
        return "loop"
      total = total + val
    result!cell = total
  else if spec!0 = "max"
    names = spec!1
    max_val = null
    , name in names
      val = evaluate(name, visited)
      if val = "loop"
        result!cell = "loop"
        return "loop"
      if max_val = null
        max_val = val
      else if val > max_val
        max_val = val
    result!cell = max_val
  
  return result!cell

, cell in keys(input_map)
  evaluate(cell, {})

result
```

### runoff
```
= runoff voting
names = input!("names")
ballots = input!("ballots")

standings = map(names, (n) | true)
out_order = []

, while true
  votes = {}
  total_votes = 0
  
  , (count, choices) in ballots
    given = false
    , choice in choices
      if choice in keys(standings)
        if not (choice in keys(votes))
          votes!choice = 0
        votes!choice = votes!choice + count
        total_votes = total_votes + count
        given = true
        break
  
  if len(standings) = 1
    winner = shift(keys(standings))
    break
  
  standing_names = keys(standings)
  vote_list = map(standing_names, (n) | [n, votes!(n) or 0])
  
  highest_votes = max_val(vote_list, (v) | v!1)!1
  
  if highest_votes * 2 > total_votes
    winner = max_val(vote_list, (v) | v!1)!0
    break
  
  min_votes = min_val(vote_list, (v) | v!1)!1
  out_names = filter(vote_list, (v) | v!1 = min_votes)
  to_remove = max_val(out_names, (v) | v!0)!0
  
  remove(standings, to_remove)
  push(out_order, to_remove)

{ "winner": winner, "rounds": 1, "out": out_order }
```

### cursor
```
= text cursor editing
keys_list = input
text = ""
cursor = 0

, key in keys_list
  if len(key) = 1
    text = text!(0, cursor) < key < text!cursor
    cursor = cursor + 1
  else if key = "left"
    if cursor > 0
      cursor = cursor - 1
  else if key = "right"
    if cursor < len(text)
      cursor = cursor + 1
  else if key = "home"
    cursor = 0
  else if key = "end"
    cursor = len(text)
  else if key = "back"
    if cursor > 0
      text = text!(0, cursor - 1) < text!cursor
      cursor = cursor - 1
  else if key = "del"
    if cursor < len(text)
      text = text!(0, cursor) < text!(cursor + 1)
  else if key = "word"
    while cursor > 0
      if text!(cursor - 1) != " "
        break
      cursor = cursor - 1
    while cursor > 0
      if text!(cursor - 1) = " "
        break
      cursor = cursor - 1
    text = text!(0, cursor) < text!(cursor)

text!(0, cursor) < "|" < text!cursor
```

### tennis
```
= tennis scoring
points_str = input
a_games = 0
b_games = 0
a_points = 0
b_points = 0
set_over = false
tiebreak = false

, point in points_str
  if set_over
    break
  
  if point = "A"
    a_points = a_points + 1
  else
    b_points = b_points + 1
  
  if tiebreak
    if a_points >= 7
      if a_points - b_points >= 2
        a_games = a_games + 1
        set_over = true
    else if b_points >= 7
      if b_points - a_points >= 2
        b_games = b_games + 1
        set_over = true
  else
    if a_points >= 4
      if a_points - b_points >= 2
        a_games = a_games + 1
        a_points = 0
        b_points = 0
    else if b_points >= 4
      if b_points - a_points >= 2
        b_games = b_games + 1
        a_points = 0
        b_points = 0
    
    if a_games >= 6
      if b_games >= 6
        tiebreak = true
      else if a_games - b_games >= 2
        set_over = true
    else if b_games >= 6
      if a_games - b_games >= -2
        set_over = true

winner = null
if set_over
  if a_games > b_games
    winner = "A"
  else
    winner = "B"
  points_text = ""
else
  if tiebreak
    points_text = str(a_points) < "-" < str(b_points)
  else
    score_map = {0: "0", 1: "15", 2: "30", 3: "40"}
    if a_points >= 3
      if b_points >= 3
        if a_points = b_points
          points_text = "deuce"
        else if a_points > b_points
          points_text = "ad A"
        else
          points_text = "ad B"
      else
        points_text = "40-" < score_map!b_points
    else if b_points >= 3
      points_text = score_map!a_points < "-40"
    else
      points_text = score_map!a_points < "-" < score_map!b_points

{ "games": [a_games, b_games], "points": points_text, "winner": winner }
```

### dice
```
= dice scoring
throws = input
scores_list = []
total = 0

, throw in throws
  counts = {}
  , die in throw
    if not (die in keys(counts))
      counts!die = 0
    counts!die = counts!die + 1
  
  score = 0
  
  if len(counts) = 6
    score = 1500
  else
    , (die, count) in entries(counts)
      if count >= 3
        if die = 1
          base = 1000
        else
          base = 100 * die
        
        if count = 3
          score = score + base
        else if count = 4
          score = score + base * 2
        else if count = 5
          score = score + base * 4
        else
          score = score + base * 8
      else
        if die = 1
          score = score + count * 100
        else if die = 5
          score = score + count * 50
  
  push(scores_list, score)
  
  if score = 0
    total = total / 2
  else
    total = total + score
  
  if total >= 2000
    break

{ "scores": scores_list, "total": total }
```

### lift
```
= lift scheduler
at = input!("at")
stops = input!("stops")
order = []
times = []
empty = 0

, (i, (from, to)) in stops (idx)
  times!idx = null

current = at
in_lift = null

, while len(order) < len(stops)
  best = -1
  best_dist = null
  
  , (i, (from, to)) in stops (idx)
    if not (idx in order)
      dist = abs(from - current)
      if best = -1
        best = idx
        best_dist = dist
      else
        if dist < best_dist
          best = idx
          best_dist = dist
        else if dist = best_dist
          if from < stops!best!0
            best = idx
          else if from = stops!best!0
            if idx < best
              best = idx
  
  (from, to) = stops!best
  
  if from != current
    if from > current
      empty = empty + (from - current)
    else
      empty = empty + (current - from)
    current = from
  
  times!best = current * 2 + 2
  current = to
  if to != current
    times!best = times!best + abs(to - current)
  current = to
  
  push(order, best)

{ "order": order, "times": times, "empty": empty }
```

### versions
```
= version comparator
have = input!("have")
min_version = input!("min")

fn parse_version(v)
  parts = split(v, "-")
  nums_str = parts!0
  tag = ""
  if len(parts) > 1
    tag = parts!1
  
  num_parts = split(nums_str, ".")
  nums = map(num_parts, (x) | int(x))
  
  { "nums": nums, "tag": tag }

fn compare_versions(a, b)
  av = parse_version(a)
  bv = parse_version(b)
  
  , (i) (0, 4)
    an = 0
    bn = 0
    if i < len(av!"nums")
      an = av!"nums"!i
    if i < len(bv!"nums")
      bn = bv!"nums"!i
    
    if an < bn
      return -1
    else if an > bn
      return 1
  
  if av!"tag" = ""
    if bv!"tag" = ""
      return 0
    else
      return 1
  else
    if bv!"tag" = ""
      return -1
    else
      if av!"tag" < bv!"tag"
        return -1
      else if av!"tag" > bv!"tag"
        return 1
      else
        return 0

sorted_versions = sort(have, compare_versions)

best = null
, v in sorted_versions
  if compare_versions(v, min_version) >= 0
    pv = parse_version(v)
    if pv!"tag" = ""
      best = v
      break

{ "sorted": sorted_versions, "best": best }
```

### stack
```
= box stacking
width = input!("width")
boxes = input!("boxes")

heights = []
, (i) (0, width)
  push(heights, 0)

skipped = 0
bad = 0

, (col, wide, high) in boxes
  if col + wide > width
    skipped = skipped + 1
  else
    base_height = 0
    all_same = true
    
    , (i) (0, wide)
      h = heights!(col + i)
      if i = 0
        base_height = h
      else if h != base_height
        all_same = false
    
    if all_same
      , (i) (0, wide)
        heights!(col + i) = base_height + high
    else
      bad = bad + 1
      if bad >= 2
        , (i) (0, wide)
          if heights!(col + i) > 0
            heights!(col + i) = heights!(col + i) - high

{ "heights": heights, "skipped": skipped, "bad": bad }
```

### tax
```
= tax calculator
bands = input!("bands")
incomes = input!("incomes")

taxes = []
loss = 0

, income in incomes
  if income < 0
    loss = loss - income
  else
    tax = 0
    if loss > 0
      used = min(loss, income)
      income = income - used
      loss = loss - used
    
    remaining = income
    , (up_to, percent) in bands
      if remaining <= 0
        break
      
      if up_to = null
        taxable = remaining
      else
        taxable = min(remaining, up_to)
      
      tax = tax + taxable * percent / 100
      remaining = remaining - taxable
    
    push(taxes, tax)

{ "taxes": taxes, "loss": loss }
```

### regions
```
= region analyzer
grid = input
regions_list = []
visited = {}

fn get_neighbors(r, c)
  neighbors = []
  if r > 0
    push(neighbors, [r - 1, c])
  if r < len(grid) - 1
    push(neighbors, [r + 1, c])
  if c > 0
    push(neighbors, [r, c - 1])
  if c < len(grid!0) - 1
    push(neighbors, [r, c + 1])
  neighbors

, (r) (0, len(grid))
  , (c) (0, len(grid!r))
    if not ([r, c] in keys(visited))
      cell = grid!r!c
      if cell != "."
        queue = [[r, c]]
        cells = []
        touches = {}
        
        , while len(queue) > 0
          (cr, cc) = shift(queue)
          if [cr, cc] in keys(visited)
            continue
          
          visited!([cr, cc]) = true
          push(cells, [cr, cc])
          
          , (nr, nc) in get_neighbors(cr, cc)
            neighbor = grid!nr!nc
            if neighbor = cell
              if not ([nr, nc] in keys(visited))
                push(queue, [nr, nc])
            else if neighbor != "."
              touches!neighbor = true
        
        if len(cells) >= 2
          push(regions_list, [cell, len(cells), touches, cells!0])

regions_list = sort(regions_list, (r) | -r!1 / (1000000 + r!2 * 1000 + r!3!0 * 100 + r!3!1))

result = map(regions_list, (r) | [r!0, r!1, len(r!2)])
result
```

### words
```
= number to words
num = input

ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

fn num_to_words(n)
  if n = 0
    return "zero"
  
  parts = []
  
  if n < 0
    push(parts, "minus")
    n = -n
  
  if n >= 1000
    thousands = n / 1000
    push(parts, ones!thousands < " thousand")
    n = n - thousands * 1000
    if n > 0
      if n < 100
        push(parts, "and")
      else
        push(parts, ",")
  
  if n >= 100
    hundreds = n / 100
    push(parts, ones!hundreds < " hundred")
    n = n - hundreds * 100
    if n > 0
      push(parts, "and")
  
  if n >= 20
    ten = n / 10
    unit = n - ten * 10
    if unit > 0
      push(parts, tens!ten < "-" < ones!unit)
    else
      push(parts, tens!ten)
  else if n >= 10
    push(parts, teens!(n - 10))
  else if n > 0
    push(parts, ones!n)
  
  join(parts, " ")

num_to_words(num)
```

### install
```
= package installer
needs_map = input!("needs")
ask_list = input!("ask")

installed = []
failed = []

fn install_package(pkg, visiting)
  if pkg in installed
    return true
  
  if pkg in keys(visiting)
    return false
  
  if not (pkg in keys(needs_map))
    return false
  
  visiting!pkg = true
  
  deps = needs_map!pkg
  , dep in deps
    if not install_package(dep, visiting)
      return false
  
  remove(visiting, pkg)
  push(installed, pkg)
  return true

, pkg in ask_list
  if not install_package(pkg, {})
    push(failed, pkg)

{ "installed": installed, "failed": failed }
```

### poker
```
= poker hand evaluator
hands = input

fn rank_value(r)
  ranks = "23456789TJQKA"
  find(ranks, r)

fn get_hand_kind(hand)
  ranks = map(hand, (c) | c!0)
  suits = map(hand, (c) | c!1)
  
  rank_counts = {}
  , r in ranks
    if not (r in keys(rank_counts))
      rank_counts!r = 0
    rank_counts!r = rank_counts!r + 1
  
  counts = sort(values(rank_counts))
  
  is_flush = true
  , (i) (1, len(suits))
    if suits!i != suits!0
      is_flush = false
  
  is_straight = false
  sorted_ranks = sort(map(ranks, rank_value))
  if sorted_ranks!0 + 4 = sorted_ranks!4
    is_straight = true
  else if sorted_ranks = [0, 1, 2, 3, 12]
    is_straight = true
  
  if is_straight
    if is_flush
      return "straight flush"
  
  if counts = [1, 1, 1, 2]
    return "pair"
  else if counts = [1, 2, 2]
    return "two pair"
  else if counts = [1, 1, 3]
    return "three"
  else if counts = [2, 3]
    return "full house"
  else if counts = [1, 1, 1, 1, 4]
    return "four"
  
  if is_flush
    return "flush"
  
  if is_straight
    return "straight"
  
  return "high"

kinds = map(hands, get_hand_kind)
best = 0

{ "kinds": kinds, "best": best }
```

### csv
```
= CSV parser
text = input
lines = split(text, "\n")
result = []
first_field_count = null

, line in lines
  if len(trim(line)) = 0
    continue
  
  fields = []
  i = 0
  
  , while i < len(line)
    if line!i = "\""
      i = i + 1
      field = ""
      , while i < len(line)
        if line!i = "\""
          if i + 1 < len(line)
            if line!(i + 1) = "\""
              field = field < "\""
              i = i + 2
            else
              i = i + 1
              break
          else
            i = i + 1
            break
        else
          field = field < line!i
          i = i + 1
      
      if i > len(line)
        return null
      
      push(fields, field)
      
      if i < len(line)
        if line!i != ","
          return null
        i = i + 1
    else
      field = ""
      , while i < len(line)
        if line!i = ","
          break
        field = field < line!i
        i = i + 1
      
      push(fields, trim(field))
      
      if i < len(line)
        i = i + 1
  
  if first_field_count = null
    first_field_count = len(fields)
  else if len(fields) != first_field_count
    return null
  
  push(result, fields)

result
```

### packer
```
= text packer
text = input
packed = ""
saved = 0

i = 0
, while i < len(text)
  best_save = 0
  best_piece = ""
  best_count = 0
  
  , piece_len (1, 4)
    if i + piece_len <= len(text)
      piece = text!(i, i + piece_len)
      count = 1
      j = i + piece_len
      
      , while j + piece_len <= len(text)
        if text!(j, j + piece_len) = piece
          count = count + 1
          j = j + piece_len
        else
          break
      
      total_len = count * piece_len
      if total_len >= 4
        save = total_len - len(piece) - 1 - len(str(count))
        if save > best_save
          best_save = save
          best_piece = piece
          best_count = count
  
  if best_save > 0
    packed = packed < "(" < best_piece < str(best_count) < ")"
    i = i + best_count * len(best_piece)
  else
    packed = packed < text!i
    i = i + 1

saved = len(text) - len(packed)

{ "packed": packed, "saved": saved }
```

### recipe
```
= recipe calculator
store = input!("store")
rules = input!("rules")
want = input!("want")

(want_thing, want_count) = want
runs = {}
missing = {}

fn get_thing(thing, need)
  have = store!(thing) or 0
  if have >= need
    store!thing = have - need
    return
  
  need = need - have
  store!thing = 0
  
  if not (thing in keys(rules))
    if not (thing in keys(missing))
      missing!thing = 0
    missing!thing = missing!thing + need
    return
  
  rule = rules!thing
  makes = rule!"makes"
  from_items = rule!"from"
  
  times = (need + makes - 1) / makes
  if not (thing in keys(runs))
    runs!thing = 0
  runs!thing = runs!thing + times
  
  , (ingredient, count) in entries(from_items)
    get_thing(ingredient, count * times)
  
  made = times * makes
  store!thing = (store!thing) or 0 + made - need

get_thing(want_thing, want_count)

{ "runs": runs, "missing": missing }
```

### shifts
```
= shift pay calculator
shifts = input
pay_list = []
total_minutes = 0

, (start_str, end_str) in shifts
  start_min = minutes(start_str)
  end_min = minutes(end_str)
  
  if end_min <= start_min
    end_min = end_min + 24 * 60
  
  shift_len = end_min - start_min
  
  unpaid = 0
  if shift_len > 6 * 60
    unpaid = 30
  
  paid_len = shift_len - unpaid
  total_minutes = total_minutes + paid_len
  
  pay = 0
  
  current_min = start_min
  end_minute = current_min + shift_len
  
  night_start = 22 * 60
  night_end = 6 * 60
  
  , while current_min < end_minute
    if current_min >= unpaid + start_min
      segment_start = max(current_min, end_minute - paid_len)
      segment_end = min(current_min + 60, end_minute)
      
      if segment_start < night_start
        if segment_end > night_start
          segment_end = night_start
      
      segment_len = segment_end - segment_start
      
      is_night = current_min >= night_start
      rate = 2 if is_night else 1
      
      pay = pay + segment_len * rate
    
    current_min = current_min + 60
  
  push(pay_list, pay)

hours = total_minutes / 60
mins = total_minutes - hours * 60

{ "pay": pay_list, "total": str(hours) < ":" < pad(mins, 2, "0") }
```