### vending
```
# rules:
#   coin v: add to credit if v in [1,2,5,10], else refuse
#   pick item: refuse if unknown, sold out, or cost > credit; else decrement count, subtract price from credit
#   back: pay out all credit, credit becomes 0
#   return sold items in order, count refused coins and picks, total paid by back, credit at end
# state: credit = 0; sold = []; refused = 0
# edges: empty events gives all zeros and empty sold; back with 0 credit pays 0
example {"stock":{"cola":[2,9],"nuts":[2,5]},"events":[["back"],["coin",5],["pick","nuts"],["pick","nuts"],["pick","nuts"],["pick","nuts"],["coin",3],["pick","nuts"]]} => {"sold":["nuts"],"refused":5,"paid":0,"credit":0}
example {"stock":{"cola":[2,6],"nuts":[3,4]},"events":[["coin",3],["pick","nuts"],["coin",1],["pick","nuts"],["coin",2],["pick","nuts"],["back"],["coin",20],["coin",1],["pick","cola"],["pick","nuts"],["pick","nuts"]]} => {"sold":[],"refused":8,"paid":3,"credit":1}

fn main(input) {
  let stock = input["stock"]
  let credit = 0
  let sold = []
  let refused = 0
  let paid = 0
  for event in input["events"] {
    let kind = event[0]
    if kind == "coin" {
      let v = event[1]
      if v in [1, 2, 5, 10] {
        credit += v
      } else {
        refused += 1
      }
    } else if kind == "pick" {
      let item = event[1]
      if item not in stock {
        refused += 1
      } else {
        let count, price = stock[item]
        if count == 0 or price > credit {
          refused += 1
        } else {
          stock[item][0] -= 1
          credit -= price
          push(sold, item)
        }
      }
    } else if kind == "back" {
      paid += credit
      credit = 0
    }
  }
  return {"sold": sold, "refused": refused, "paid": paid, "credit": credit}
}
```

### library
```
# rules:
#   borrow refused: title out, reader has 2 books, reader has book > 14 days old
#   return refused: reader does not have title
#   fine: days over 14, capped at 10
#   return refused positions (0-indexed), fines by reader alphabetically, out titles alphabetically
# state: out = map from title to [day_borrowed, borrower]; held = map from reader to [titles with days borrowed]
# edges: empty input gives empty refused, fines, out
example [[7,"return","ann","emma"],[17,"borrow","bo","ulysses"],[27,"borrow","ann","dune"],[34,"borrow","bo","ulysses"],[44,"borrow","ann","dune"],[45,"borrow","ann","emma"]] => {"refused":[0,3,4,5],"fines":[],"out":["dune","ulysses"]}
example [[3,"borrow","ann","ulysses"],[3,"return","bo","emma"],[3,"borrow","ann","dune"],[6,"return","bo","emma"],[13,"return","ann","dune"],[16,"return","ann","dune"],[16,"borrow","bo","emma"],[23,"borrow","ann","emma"],[24,"return","ann","dune"],[27,"borrow","bo","ulysses"],[28,"borrow","bo","ulysses"]] => {"refused":[1,3,5,7,8,9,10],"fines":[],"out":["emma","ulysses"]}

fn main(input) {
  let out = {}
  let held = {}
  let refused = []
  let fines = {}
  for i, event in input at pos {
    let day, kind, who, title = event
    if kind == "borrow" {
      let can_borrow = true
      if title in out {
        can_borrow = false
      } else if who not in held {
        held[who] = []
      } else if len(held[who]) >= 2 {
        can_borrow = false
      } else {
        for item, borrow_day in held[who] {
          if day - borrow_day > 14 {
            can_borrow = false
            break
          }
        }
      }
      if can_borrow {
        out[title] = [day, who]
        push(held[who], [title, day])
      } else {
        push(refused, pos)
      }
    } else {
      if who not in held or find(held[who], x => x[0] == title) == -1 {
        push(refused, pos)
      } else {
        let idx = find(held[who], x => x[0] == title)
        let borrow_day = held[who][idx][1]
        remove(held[who], idx)
        if day - borrow_day > 14 {
          let fine = min(day - borrow_day - 14, 10)
          fines[who] = (fines[who] ?? 0) + fine
        }
        remove(out, title)
      }
    }
  }
  let fine_list = sort(entries(fines), e => e[0])
  return {"refused": refused, "fines": fine_list, "out": sort(keys(out))}
}
```

### limiter
```
# rules:
#   call let through if fewer than n calls of same user let through in last w seconds (second-w < s)
#   refused calls don't count
#   worst: user with most refused, first alphabetically if tie, null if none refused
# state: let_through = map from user to list of seconds let through; refused_count = map from user to count
# edges: empty calls gives all true and null worst
example {"limit":2,"window":7,"calls":[[0,"bo"],[3,"bo"],[4,"cy"],[5,"cy"],[6,"ann"],[7,"ann"],[10,"cy"],[11,"bo"],[13,"cy"]]} => {"let":[true,true,true,true,true,true,false,true,true],"worst":"cy"}
example {"limit":2,"window":2,"calls":[[3,"ann"],[4,"ann"],[5,"ann"],[5,"ann"],[5,"bo"],[5,"bo"],[5,"cy"],[6,"cy"],[7,"bo"],[9,"cy"],[10,"ann"],[11,"cy"],[11,"ann"]]} => {"let":[true,true,true,false,true,true,true,true,true,true,true,true,true],"worst":"ann"}

fn main(input) {
  let limit = input["limit"]
  let window = input["window"]
  let calls = input["calls"]
  let let_through = {}
  let refused_count = {}
  let results = []
  for second, user in calls {
    if user not in let_through {
      let_through[user] = []
      refused_count[user] = 0
    }
    let recent = filter(let_through[user], s => second - window < s)
    if len(recent) < limit {
      push(let_through[user], second)
      push(results, true)
    } else {
      refused_count[user] += 1
      push(results, false)
    }
  }
  let worst = null
  let max_refused = 0
  for user, count in refused_count {
    if count > max_refused or (count == max_refused and (worst == null or user < worst)) {
      worst = user
      max_refused = count
    }
  }
  return {"let": results, "worst": worst}
}
```

### robot
```
# rules:
#   F: move forward 1 cell, bump if wall or off grid
#   L, R: turn quarter left or right
#   number: repeat next letter that many times
#   return position, facing, bumps, seen cells
# state: pos = start position; facing = up; bumps = 0; seen = set of positions
# edges: empty program gives start position, up, 0 bumps, 1 seen
example {"rows":["##...","..#.S",".#..."],"program":"FF3R3L"} => {"at":[0,4],"facing":"up","bumps":1,"seen":2}
example {"rows":["S.","..","#.",".."],"program":"0FLFFLRF4FF"} => {"at":[0,0],"facing":"left","bumps":8,"seen":1}

fn main(input) {
  let rows = input["rows"]
  let program = input["program"]
  let start_r = 0
  let start_c = 0
  for r in range(0, len(rows)) {
    for c in range(0, len(rows[r])) {
      if rows[r][c] == "S" {
        start_r = r
        start_c = c
      }
    }
  }
  let r = start_r
  let c = start_c
  let facing = "up"
  let facing_dirs = {"up": [-1, 0], "right": [0, 1], "down": [1, 0], "left": [0, -1]}
  let facing_order = ["up", "right", "down", "left"]
  let bumps = 0
  let seen = {}
  seen[[r, c]] = true
  let i = 0
  while i < len(program) {
    let ch = program[i]
    if isdigit(ch) {
      let num_str = ""
      while i < len(program) and isdigit(program[i]) {
        num_str += program[i]
        i += 1
      }
      let count = int(num_str)
      if i < len(program) {
        let cmd = program[i]
        for _ in range(0, count) {
          if cmd == "F" {
            let dr, dc = facing_dirs[facing]
            let nr = r + dr
            let nc = c + dc
            if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows[nr]) and rows[nr][nc] != "#" {
              r = nr
              c = nc
              seen[[r, c]] = true
            } else {
              bumps += 1
            }
          } else if cmd == "L" {
            let idx = find(facing_order, f => f == facing)
            facing = facing_order[(idx - 1 + 4) % 4]
          } else if cmd == "R" {
            let idx = find(facing_order, f => f == facing)
            facing = facing_order[(idx + 1) % 4]
          }
        }
        i += 1
      }
    } else if ch == "F" {
      let dr, dc = facing_dirs[facing]
      let nr = r + dr
      let nc = c + dc
      if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows[nr]) and rows[nr][nc] != "#" {
        r = nr
        c = nc
        seen[[r, c]] = true
      } else {
        bumps += 1
      }
      i += 1
    } else if ch == "L" {
      let idx = find(facing_order, f => f == facing)
      facing = facing_order[(idx - 1 + 4) % 4]
      i += 1
    } else if ch == "R" {
      let idx = find(facing_order, f => f == facing)
      facing = facing_order[(idx + 1) % 4]
      i += 1
    } else {
      i += 1
    }
  }
  return {"at": [r, c], "facing": facing, "bumps": bumps, "seen": len(seen)}
}
```

### rooms
```
# rules:
#   booking rejected if end <= start
#   booking accepted if no overlap; if overlap, accepted only if rank higher than all overlaps, those removed
#   return plan in time order, rejected names in order, thrown names sorted by start then in order
# state: plan = list of [name, start, end]; rejected = []; thrown = []
# edges: empty input gives empty plan, rejected, thrown
example [["a",6,14,5],["b",6,9,1],["c",20,25,4],["d",20,20,3]] => {"plan":[["a",6,14],["c",20,25]],"rejected":["b","d"],"thrown":[]}
example [["a",12,12,4],["b",18,28,4],["c",2,10,4],["d",8,18,5],["e",0,10,2],["f",10,22,3]] => {"plan":[["d",8,18],["b",18,28]],"rejected":["a","e","f"],"thrown":["c"]}

fn main(input) {
  let plan = []
  let rejected = []
  let thrown = []
  for name, start, end, rank in input {
    if end <= start {
      push(rejected, name)
    } else {
      let overlaps = []
      for i, item in plan at pos {
        let pname, pstart, pend = item
        if not (end <= pstart or start >= pend) {
          push(overlaps, pos)
        }
      }
      if len(overlaps) == 0 {
        push(plan, [name, start, end])
      } else {
        let can_accept = true
        for overlap_pos in overlaps {
          if rank <= plan[overlap_pos][3] {
            can_accept = false
          }
        }
        if can_accept {
          let to_throw = []
          for overlap_pos in sort(overlaps, x => -x) {
            push(to_throw, plan[overlap_pos][0])
            remove(plan, overlap_pos)
          }
          push(plan, [name, start, end])
          for t in to_throw {
            push(thrown, t)
          }
        } else {
          push(rejected, name)
        }
      }
    }
  }
  return {"plan": plan, "rejected": rejected, "thrown": thrown}
}
```

### monthly
```
# rules:
#   payments on start and every m months, n payments total
#   same day each month, or last day if month too short
#   if falls on Saturday or Sunday: move to Monday after, or Friday before if Monday is next month
#   leap years divisible by 4 except centuries not divisible by 400
# state: payments = []
# edges: empty payments list, single payment
example {"start":[1999,4,31],"times":3,"every":1} => [[1999,4,30],[1999,5,31],[1999,6,30]]
example {"start":[2100,5,29],"times":4,"every":2} => [[2100,5,31],[2100,7,29],[2100,9,29],[2100,11,29]]

fn leap(y) {
  return (y % 4 == 0 and y % 100 != 0) or (y % 400 == 0)
}

fn monthdays(y, m) {
  let days_in = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if m == 2 and leap(y) { return 29 }
  return days_in[m - 1]
}

fn main(input) {
  let start_y, start_m, start_d = input["start"]
  let times = input["times"]
  let every = input["every"]
  let result = []
  let orig_d = start_d
  for i in range(0, times) {
    let y = start_y
    let m = start_m + i * every
    while m > 12 {
      m -= 12
      y += 1
    }
    let d = orig_d
    let max_d = monthdays(y, m)
    if d > max_d {
      d = max_d
    }
    let day_num = days([y, m, d])
    let wd = weekday(day_num)
    if wd == 6 or wd == 7 {
      let monday = day_num + (8 - wd)
      let mon_ymd = ymd(monday)
      if mon_ymd[1] != m {
        let friday = day_num - (wd - 5)
        day_num = friday
      } else {
        day_num = monday
      }
    }
    let final_ymd = ymd(day_num)
    push(result, final_ymd)
  }
  return result
}
```

### template
```
# rules:
#   {name} -> value or ?
#   {name|other} -> value or other (or ? if both missing and other is "")
#   {{ -> {, }} -> }
#   tags never closed or single } outside tag -> null
# state: out = ""
# edges: empty text gives "", all placeholders, all literals
example {"text":"{e|z}{e|z}{a}","values":{"a":"ann","b":"7","e":""}} => "zzann"
example {"text":"{no|some one}, {b|none}, ","values":{"a":"bo","b":"7","e":""}} => "some one, 7, "

fn main(input) {
  let text = input["text"]
  let values = input["values"]
  let out = ""
  let i = 0
  while i < len(text) {
    if text[i] == "{" {
      if i + 1 < len(text) and text[i + 1] == "{" {
        out += "{"
        i += 2
      } else {
        let j = i + 1
        while j < len(text) and text[j] != "}" {
          j += 1
        }
        if j == len(text) {
          return null
        }
        let tag = text[i + 1:j]
        let pipe = find(tag, "|")
        let name = ""
        let other = ""
        if pipe == -1 {
          name = tag
        } else {
          name = tag[0:pipe]
          other = tag[pipe + 1:]
        }
        let val = values[name] ?? null
        if val == null or val == "" {
          if other == "" {
            out += "?"
          } else {
            out += other
          }
        } else {
          out += val
        }
        i = j + 1
      }
    } else if text[i] == "}" {
      if i + 1 < len(text) and text[i + 1] == "}" {
        out += "}"
        i += 2
      } else {
        return null
      }
    } else {
      out += text[i]
      i += 1
    }
  }
  return out
}
```

### sheet
```
# rules:
#   ["num", n] is value n
#   ["sum", names] adds values; ["max", names] takes max
#   missing cell counts as 0
#   self-loop or depends on loop: value is "loop"
# state: values = {}, computing = set of cells being computed
# edges: empty sheet, single cell, all loops
example {"b":["sum",["a"]],"c":["sum",["z"]],"a":["num",-2]} => {"b":-2,"c":0,"a":-2}
example {"e":["sum",["a","f","a"]],"c":["num",-5],"a":["sum",["c"]],"f":["sum",["f","a","a"]]} => {"e":"loop","c":-5,"a":-5,"f":"loop"}

fn compute(cell, sheet, values, computing) {
  if cell in values {
    return values[cell]
  }
  if cell in computing {
    return "loop"
  }
  if cell not in sheet {
    values[cell] = 0
    return 0
  }
  let spec = sheet[cell]
  push(computing, cell)
  if spec[0] == "num" {
    values[cell] = spec[1]
  } else if spec[0] == "sum" {
    let sum = 0
    for name in spec[1] {
      let v = compute(name, sheet, values, computing)
      if v == "loop" {
        values[cell] = "loop"
        remove(computing, find(computing, x => x == cell))
        return "loop"
      }
      sum += v
    }
    values[cell] = sum
  } else if spec[0] == "max" {
    let max_v = null
    for name in spec[1] {
      let v = compute(name, sheet, values, computing)
      if v == "loop" {
        values[cell] = "loop"
        remove(computing, find(computing, x => x == cell))
        return "loop"
      }
      if max_v == null or v > max_v {
        max_v = v
      }
    }
    values[cell] = max_v ?? 0
  }
  remove(computing, find(computing, x => x == cell))
  return values[cell]
}

fn main(input) {
  let values = {}
  let computing = []
  for cell in keys(input) {
    compute(cell, input, values, computing)
  }
  return values
}
```

### runoff
```
# rules:
#   each ballot gives count to first remaining name; none left -> nobody
#   if winner has > half votes or only one name left -> end
#   else eliminate name with fewest votes; ties: last alphabetically
# state: standing = set of names; rounds = 1; out = []
# edges: one name wins immediately, tie for fewest
example {"names":["bo","cy","ann","di"],"ballots":[[2,["ann","di","bo","cy"]],[1,["cy","ann","bo","di"]]]} => {"winner":"ann","rounds":1,"out":[]}
example {"names":["ann","bo"],"ballots":[[5,["ann","bo"]],[3,["ann","bo"]],[1,["bo"]],[5,["bo"]],[5,["bo","ann"]],[1,["ann","bo"]]]} => {"winner":"bo","rounds":1,"out":[]}

fn main(input) {
  let names = input["names"]
  let ballots = input["ballots"]
  let standing = {}
  for name in names {
    standing[name] = true
  }
  let rounds = 0
  let out = []
  while true {
    rounds += 1
    let votes = {}
    let total = 0
    for count, choices in ballots {
      let voted = false
      for choice in choices {
        if choice in standing {
          votes[choice] = (votes[choice] ?? 0) + count
          total += count
          voted = true
          break
        }
      }
    }
    let standing_list = keys(standing)
    if len(standing_list) == 0 {
      break
    }
    let winner = standing_list[0]
    for name in standing_list {
      let v = votes[name] ?? 0
      if v * 2 > total {
        return {"winner": name, "rounds": rounds, "out": out}
      }
    }
    if len(standing_list) == 1 {
      return {"winner": standing_list[0], "rounds": rounds, "out": out}
    }
    let min_votes = null
    for name in standing_list {
      let v = votes[name] ?? 0
      if min_votes == null or v < min_votes {
        min_votes = v
      }
    }
    let losers = filter(standing_list, name => (votes[name] ?? 0) == min_votes)
    losers = sort(losers)
    let to_remove = losers[-1]
    remove(standing, to_remove)
    push(out, to_remove)
  }
  return {"winner": null, "rounds": rounds, "out": out}
}
```

### cursor
```
# rules:
#   a-z: insert at cursor, cursor moves after
#   left, right: move cursor
#   home, end: cursor to start/end
#   back: remove char before cursor
#   del: remove char after cursor
#   word: remove spaces before cursor, then chars before those to next space or start
#   return text with | at cursor
# state: text = ""; cursor = 0
# edges: empty keys, all word commands
example ["a","del","home"," ","word","d","home","word","home","a"] => "a|da"
example ["c"," ","back","e","end","word","left","b","left","e","left"," ","home","e"] => "e| eb"

fn main(input) {
  let text = ""
  let cursor = 0
  for key in input {
    if key == "home" {
      cursor = 0
    } else if key == "end" {
      cursor = len(text)
    } else if key == "left" {
      cursor = max(0, cursor - 1)
    } else if key == "right" {
      cursor = min(len(text), cursor + 1)
    } else if key == "back" {
      if cursor > 0 {
        text = text[0:cursor - 1] + text[cursor:]
        cursor -= 1
      }
    } else if key == "del" {
      if cursor < len(text) {
        text = text[0:cursor] + text[cursor + 1:]
      }
    } else if key == "word" {
      let i = cursor - 1
      while i >= 0 and text[i] == " " {
        i -= 1
      }
      let j = i
      while j >= 0 and text[j] != " " {
        j -= 1
      }
      let start = j + 1
      text = text[0:start] + text[cursor:]
      cursor = start
    } else {
      text = text[0:cursor] + key + text[cursor:]
      cursor += 1
    }
  }
  return text[0:cursor] + "|" + text[cursor:]
}
```

### tennis
```
# rules:
#   game: 4+ points, lead 2
#   set: 6+ games, lead 2, or 7-6
#   at 6-6: tie-break (7+ points, lead 2)
#   points display: 0,15,30,40 or deuce/ad or tie-break numbers
# state: a_games = 0; b_games = 0; a_points = 0; b_points = 0; tiebreak = false
# edges: set won stops counting, deuce handling
example "BBBAABABBBABABAABBABBABBABBBAABAABBBBABBAA" => {"games":[0,4],"points":"deuce","winner":null}
example "AAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBBBA" => {"games":[6,6],"points":"1-2","winner":null}

fn main(input) {
  let a_games = 0
  let b_games = 0
  let a_points = 0
  let b_points = 0
  let tiebreak = false
  for point in input {
    if a_games >= 6 and b_games >= 6 and a_games + b_games >= 12 {
      break
    }
    if a_games >= 6 and b_games >= 6 and a_games == b_games {
      tiebreak = true
    } else {
      tiebreak = false
    }
    if point == "A" {
      a_points += 1
    } else {
      b_points += 1
    }
    if tiebreak {
      if a_points >= 7 and a_points - b_points >= 2 {
        a_games += 1
        a_points = 0
        b_points = 0
        tiebreak = false
      } else if b_points >= 7 and b_points - a_points >= 2 {
        b_games += 1
        a_points = 0
        b_points = 0
        tiebreak = false
      }
    } else {
      if a_points >= 4 and a_points - b_points >= 2 {
        a_games += 1
        a_points = 0
        b_points = 0
      } else if b_points >= 4 and b_points - a_points >= 2 {
        b_games += 1
        a_points = 0
        b_points = 0
      }
    }
  }
  let winner = null
  if a_games >= 6 and b_games >= 6 and a_games + b_games >= 12 {
    winner = a_games > b_games ? "A" : "B"
  } else if a_games >= 6 and a_games - b_games >= 2 {
    winner = "A"
  } else if b_games >= 6 and b_games - a_games >= 2 {
    winner = "B"
  }
  let points_str = ""
  if winner != null {
    points_str = ""
  } else if tiebreak {
    points_str = str(a_points) + "-" + str(b_points)
  } else {
    let scores = ["0", "15", "30", "40"]
    if a_points < 4 and b_points < 4 {
      points_str = scores[a_points] + "-" + scores[b_points]
    } else if a_points >= 3 and b_points >= 3 {
      if a_points == b_points {
        points_str = "deuce"
      } else if a_points > b_points {
        points_str = "ad A"
      } else {
        points_str = "ad B"
      }
    } else {
      points_str = scores[min(a_points, 3)] + "-" + scores[min(b_points, 3)]
    }
  }
  return {"games": [a_games, b_games], "points": points_str, "winner": winner}
}
```

### dice
```
# rules:
#   3+: 100*n (1000 for 1), doubled per die 4-6
#   100 per 1, 50 per 5 (not in 3+ group)
#   all 1-6: 1500
#   0 score: lose half total (rounded down)
#   end when total >= 2000
# state: total = 0; scores = []
# edges: single throw, all 1500s
example [[5,5,6],[2,3,2,3],[5,5,5,1,1]] => {"scores":[100,0,700],"total":750}
example [[6,6,4,4,4],[1,3,2,5,6,4],[4,4,4],[3,5,1,3],[6]] => {"scores":[400,1500,400],"total":2300}

fn main(input) {
  let total = 0
  let scores = []
  for throw in input {
    let counts = {}
    for die in throw {
      counts[die] = (counts[die] ?? 0) + 1
    }
    let score = 0
    if len(throw) == 6 and len(keys(counts)) == 6 {
      score = 1500
    } else {
      for num, count in counts {
        if count >= 3 {
          if num == 1 {
            score += 1000
          } else {
            score += 100 * num
          }
          if count >= 4 {
            score *= 2
          }
          if count >= 5 {
            score *= 2
          }
          if count >= 6 {
            score *= 2
          }
        } else {
          if num == 1 {
            score += 100 * count
          } else if num == 5 {
            score += 50 * count
          }
        }
      }
    }
    push(scores, score)
    if score == 0 {
      total = total / 2
    } else {
      total += score
    }
    if total >= 2000 {
      break
    }
  }
  return {"scores": scores, "total": total}
}
```

### lift
```
# rules:
#   lift fetches person with nearest from, ties: lower floor, same floor: lowest number
#   go to from, pick up (2s), go to to, drop (2s), each floor 1s
#   return order served, times out for each person, floors moved empty
# state: at = start position; served = []; times = []
# edges: single person, all at same location
example {"at":2,"stops":[[6,8],[4,7],[1,3]]} => {"order":[2,1,0],"times":[22,15,7],"empty":3}
example {"at":9,"stops":[[2,1],[2,9],[8,2],[7,3]]} => {"order":[2,0,1,3],"times":[16,28,11,38],"empty":4}

fn main(input) {
  let at = input["at"]
  let stops = input["stops"]
  let n = len(stops)
  let served = []
  let times = {}
  let empty = 0
  let waiting = {}
  for i in range(0, n) {
    waiting[i] = true
  }
  while len(served) < n {
    let best = -1
    let best_dist = null
    let best_floor = null
    let best_num = null
    for i in keys(waiting) {
      let i_int = int(i)
      let from, to = stops[i_int]
      let dist = from > at ? from - at : at - from
      if best == -1 or dist < best_dist or (dist == best_dist and from < best_floor) or (dist == best_dist and from == best_floor and i_int < best_num) {
        best = i_int
        best_dist = dist
        best_floor = from
        best_num = i_int
      }
    }
    let from, to = stops[best]
    empty += (from > at ? from - at : at - from)
    at = from
    at = to
    times[best] = empty + 4 + (from > to ? from - to : to - from)
    push(served, best)
    remove(waiting, str(best))
  }
  let times_list = []
  for i in range(0, n) {
    push(times_list, times[i])
  }
  return {"order": served, "times": times_list, "empty": empty - (from > to ? from - to : to - from)}
}
```

### versions
```
# rules:
#   compare number by number, missing = 0
#   equal numbers: tagged < untagged, tags alphabetical
#   return sorted, best = highest untagged >= min (first if equal)
# state: sorted_list = []
# edges: all equal, all with tags
example {"have":["0","1.2.10","1.0","0.10-rc","2","1"],"min":"0"} => {"sorted":["0","0.10-rc","1.0","1","1.2.10","2"],"best":"2"}
example {"have":["0.2","1-beta","0.1.1","2.2","0.1","0","1.2-beta"],"min":"1.10"} => {"sorted":["0","0.1","0.1.1","0.2","1-beta","1.2-beta","2.2"],"best":"2.2"}

fn parse_version(v) {
  let tag = ""
  let pipe = find(v, "-")
  if pipe != -1 {
    tag = v[pipe + 1:]
    v = v[0:pipe]
  }
  let parts = split(v, ".")
  let nums = []
  for p in parts {
    push(nums, int(p))
  }
  return [nums, tag]
}

fn main(input) {
  let have = input["have"]
  let min_v = input["min"]
  let sorted_vers = sort(have, v => {
    let nums1, tag1 = parse_version(v)
    let min_nums, min_tag = parse_version(min_v)
    return [nums1, tag1 == "" ? 1 : 0, tag1]
  })
  let best = null
  for v in sorted_vers {
    let nums, tag = parse_version(v)
    let min_nums, _ = parse_version(min_v)
    let cmp = 0
    for i in range(0, max(len(nums), len(min_nums))) {
      let n1 = i < len(nums) ? nums[i] : 0
      let n2 = i < len(min_nums) ? min_nums[i] : 0
      if n1 < n2 {
        cmp = -1
        break
      } else if n1 > n2 {
        cmp = 1
        break
      }
    }
    if cmp >= 0 and tag == "" {
      best = v
      break
    }
  }
  return {"sorted": sorted_vers, "best": best}
}
```

### stack
```
# rules:
#   box [column, wide, high] falls, rests on highest under any column it covers
#   sticks out right: skip
#   lands well: all under at same height; badly: remove it and last placed
#   return heights, skipped, bad
# state: heights = [0, 0, ...]; skipped = 0; bad = 0
# edges: empty boxes, all skip
example {"width":4,"boxes":[[2,1,3],[3,2,2],[0,1,3],[2,1,2],[2,3,3]]} => {"heights":[3,0,5,0],"skipped":2,"bad":0}
example {"width":6,"boxes":[[5,2,3],[3,1,2],[5,3,2],[4,3,3],[5,1,1],[2,2,3],[0,2,2],[4,2,1]]} => {"heights":[2,2,0,2,1,1],"skipped":3,"bad":1}

fn main(input) {
  let width = input["width"]
  let boxes = input["boxes"]
  let heights = []
  for _ in range(0, width) {
    push(heights, 0)
  }
  let skipped = 0
  let bad = 0
  let placed = []
  for col, wide, high in boxes {
    if col + wide > width {
      skipped += 1
    } else {
      let max_h = 0
      let min_h = null
      for c in range(col, col + wide) {
        max_h = max(max_h, heights[c])
        if min_h == null or heights[c] < min_h {
          min_h = heights[c]
        }
      }
      if max_h == min_h {
        for c in range(col, col + wide) {
          heights[c] = max_h + high
        }
        push(placed, [col, wide, high])
      } else {
        bad += 1
        if len(placed) > 0 {
          let last_col, last_wide, last_high = pop(placed)
          for c in range(last_col, last_col + last_wide) {
            heights[c] -= last_high
          }
          bad += 1
        }
      }
    }
  }
  return {"heights": heights, "skipped": skipped, "bad": bad}
}
```

### tax
```
# rules:
#   income bands: each part taxed at percent, rounded down
#   negative income: loss kept, applied to next incomes before tax
#   return taxes and loss at end
# state: loss_kept = 0; taxes = []
# edges: all positive, all negative, alternating
example {"bands":[[null,15]],"incomes":[-545,-646,719,-817,-191]} => {"taxes":[0,0,0,0,0],"loss":1480}
example {"bands":[[99,3],[333,11],[777,25],[null,45]],"incomes":[1203,1405,38]} => {"taxes":[329,420,1],"loss":0}

fn main(input) {
  let bands = input["bands"]
  let incomes = input["incomes"]
  let loss_kept = 0
  let taxes = []
  for income in incomes {
    if income < 0 {
      loss_kept += -income
      push(taxes, 0)
    } else {
      let taxable = income - loss_kept
      if taxable <= 0 {
        loss_kept = -taxable
        push(taxes, 0)
      } else {
        loss_kept = 0
        let tax = 0
        let prev = 0
        for up_to, percent in bands {
          let limit = up_to == null ? taxable : min(up_to, taxable)
          if limit > prev {
            let part_tax = (limit - prev) * percent / 100
            tax += part_tax
            prev = limit
          }
          if taxable <= limit {
            break
          }
        }
        push(taxes, tax)
      }
    }
  }
  return {"taxes": taxes, "loss": loss_kept}
}
```

### regions
```
# rules:
#   same letter, side-touching, form region
#   region 2+: [letter, size, touches]
#   touches = count different letters side by side
#   order: size desc, letter asc, first cell reading order
# state: visited = {}; regions_found = []
# edges: single region, multiple isolated
example ["aa","ba","ab","ba"] => [["a",3,1]]
example ["aab.","a.aa","ab.a","b.b."] => [["a",4,1],["a",3,1]]

fn main(input) {
  let rows = input
  let visited = {}
  let regions_found = []
  let directions = [[0, 1], [1, 0], [0, -1], [-1, 0]]
  for r in range(0, len(rows)) {
    for c in range(0, len(rows[r])) {
      let cell = rows[r][c]
      if cell != "." and not visited[[r, c]] {
        let letter = cell
        let cells = []
        let queue = [[r, c]]
        let head = 0
        visited[[r, c]] = true
        while head < len(queue) {
          let cr, cc = queue[head]
          head += 1
          push(cells, [cr, cc])
          for dr, dc in directions {
            let nr, nc = cr + dr, cc + dc
            if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows[nr]) and not visited[[nr, nc]] and rows[nr][nc] == letter {
              visited[[nr, nc]] = true
              push(queue, [nr, nc])
            }
          }
        }
        if len(cells) >= 2 {
          let touches = {}
          for cr, cc in cells {
            for dr, dc in directions {
              let nr, nc = cr + dr, cc + dc
              if nr >= 0 and nr < len(rows) and nc >= 0 and nc < len(rows[nr]) {
                let nb = rows[nr][nc]
                if nb != "." and nb != letter {
                  touches[nb] = true
                }
              }
            }
          }
          let first_cell = min(cells)
          push(regions_found, [letter, len(cells), len(keys(touches)), first_cell])
        }
      }
    }
  }
  regions_found = sort(regions_found, r => [-r[1], r[0], [r[3][0], r[3][1]]])
  return map(regions_found, r => [r[0], r[1], r[2]])
}
```

### words
```
# rules:
#   0-19 words, tens, hundreds, thousands
#   join with -, " and ", ", "
#   negative: "minus " prefix
# state: out = ""
# edges: 0, 1000, negative
example 630 => "six hundred and thirty"
example 5096 => "five thousand and ninety-six"

fn main(input) {
  let n = input
  if n == 0 {
    return "zero"
  }
  let neg = false
  if n < 0 {
    neg = true
    n = -n
  }
  let ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
  let tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
  let out = ""
  let thousands = n / 1000
  if thousands > 0 {
    out += ones[thousands] + " thousand"
  }
  let remainder = n % 1000
  if remainder >= 100 {
    if out != "" {
      out += ", "
    }
    let hundreds = remainder / 100
    out += ones[hundreds] + " hundred"
    remainder = remainder % 100
    if remainder > 0 {
      out += " and "
    }
  } else if remainder > 0 and out != "" {
    out += " and "
  }
  if remainder > 0 {
    if remainder < 20 {
      out += ones[remainder]
    } else {
      let tens_digit = remainder / 10
      let ones_digit = remainder % 10
      out += tens[tens_digit]
      if ones_digit > 0 {
        out += "-" + ones[ones_digit]
      }
    }
  }
  if neg {
    out = "minus " + out
  }
  return out
}
```

### install
```
# rules:
#   install in order: each needs its deps first (in order), then itself
#   already installed: skip
#   missing or cycle: fail whole request
#   return installed in order, failed requests in order
# state: installed = {}; visiting = {}
# edges: empty ask, circular deps
example {"needs":{"e":["zz"],"b":["a","e","d"],"c":[],"f":["c"],"d":[],"a":["d"]},"ask":["c","b","qq"]} => {"installed":["c"],"failed":["b","qq"]}
example {"needs":{"f":["zz"],"c":["e"],"a":["c","f","e"],"e":[],"b":["f","d","a"],"d":["a","e"]},"ask":["f","a"]} => {"installed":[],"failed":["f","a"]}

fn install_package(pkg, needs, installed, visiting) {
  if pkg in installed {
    return true
  }
  if pkg in visiting {
    return false
  }
  if pkg not in needs {
    return false
  }
  visiting[pkg] = true
  for dep in needs[pkg] {
    if not install_package(dep, needs, installed, visiting) {
      return false
    }
  }
  remove(visiting, pkg)
  installed[pkg] = true
  return true
}

fn main(input) {
  let needs = input["needs"]
  let ask = input["ask"]
  let installed = []
  let failed = []
  let installed_set = {}
  for req in ask {
    let visiting = {}
    if install_package(req, needs, installed_set, visiting) {
      push(installed, req)
    } else {
      push(failed, req)
    }
  }
  return {"installed": installed, "failed": failed}
}
```

### poker
```
# rules:
#   straight flush > four > full > flush > straight > three > two pair > pair > high
#   ties: highest card, then first
# state: kinds = []; best = null
# edges: one hand, all same kind
example [["KH","6D","QC","6H","6C"],["4S","JH","JC","8S","8H"]] => {"kinds":["three","two pair"],"best":0}
example [["9S","5D","9D","TC","TD"],["7H","JD","7C","AD","JH"],["7S","TH","6S","9H","8D"]] => {"kinds":["two pair","two pair","straight"],"best":2}

fn rank_value(r) {
  let ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"]
  return find(ranks, x => x == r)
}

fn classify(hand) {
  let ranks = []
  let suits = []
  for card in hand {
    push(ranks, rank_value(card[0]))
    push(suits, card[1])
  }
  ranks = sort(ranks)
  let is_flush = all(suits, s => s == suits[0])
  let is_straight = false
  if ranks[4] - ranks[0] == 4 and len(unique(ranks)) == 5 {
    is_straight = true
  } else if ranks == [0, 1, 2, 3, 12] {
    is_straight = true
  }
  let counts = {}
  for r in ranks {
    counts[r] = (counts[r] ?? 0) + 1
  }
  let count_vals = sort(values(counts), x => -x)
  if is_straight and is_flush {
    return "straight flush"
  } else if count_vals[0] == 4 {
    return "four"
  } else if count_vals[0] == 3 and count_vals[1] == 2 {
    return "full house"
  } else if is_flush {
    return "flush"
  } else if is_straight {
    return "straight"
  } else if count_vals[0] == 3 {
    return "three"
  } else if count_vals[0] == 2 and count_vals[1] == 2 {
    return "two pair"
  } else if count_vals[0] == 2 {
    return "pair"
  } else {
    return "high"
  }
}

fn main(input) {
  let kinds = []
  for hand in input {
    push(kinds, classify(hand))
  }
  let kind_order = ["straight flush", "four", "full house", "flush", "straight", "three", "two pair", "pair", "high"]
  let best = 0
  for i in range(1, len(input)) {
    let best_kind = kinds[best]
    let curr_kind = kinds[i]
    let best_idx = find(kind_order, x => x == best_kind)
    let curr_idx = find(kind_order, x => x == curr_kind)
    if curr_idx < best_idx {
      best = i
    }
  }
  return {"kinds": kinds, "best": best}
}
```

### csv
```
# rules:
#   fields sep by comma; quoted fields can hold commas and newlines
#   "" inside quoted field -> one "
#   wrong number of fields or unclosed quote -> null
#   empty lines dropped
# state: lines = []; expected_fields = -1
# edges: empty text, all quoted, mixed
example " 2\n 2\n\"\"\n\"q\"" => [["2"],["2"],[""],["q"]]
example "x,\"q\"\nz\"z,b c \n\"\",1\nz\"z,\"\"" => [["x","q"],["z\"z","b c"],["","1"],["z\"z",""]]

fn main(input) {
  let lines_text = split(input, "\n")
  let result = []
  let expected_fields = -1
  for line_text in lines_text {
    if line_text == "" {
      continue
    }
    let fields = []
    let i = 0
    while i < len(line_text) {
      let field = ""
      if line_text[i] == "\"" {
        i += 1
        while i < len(line_text) {
          if line_text[i] == "\"" {
            if i + 1 < len(line_text) and line_text[i + 1] == "\"" {
              field += "\""
              i += 2
            } else {
              i += 1
              break
            }
          } else {
            field += line_text[i]
            i += 1
          }
        }
        if i <= len(line_text) and (i == len(line_text) or line_text[i] == ",") {
          if i < len(line_text) {
            i += 1
          }
        } else if i < len(line_text) {
          return null
        }
      } else {
        while i < len(line_text) and line_text[i] != "," {
          field += line_text[i]
          i += 1
        }
        field = trim(field)
        if i < len(line_text) {
          i += 1
        }
      }
      push(fields, field)
    }
    if expected_fields == -1 {
      expected_fields = len(fields)
    } else if len(fields) != expected_fields {
      return null
    }
    push(result, fields)
  }
  return result
}
```

### packer
```
# rules:
#   pieces 1-3 chars repeating: (piece)(count)
#   try lengths 1,2,3; take one covering most letters, shorter if tie
#   only if covers 4+ letters; else single char
#   return packed text, saved = input length - output length
# state: packed = ""; i = 0
# edges: no repeats, all single chars
example "cacabbbb" => {"packed":"(ca2)(b4)","saved":-1}
example "cacacaabcabcabcabcbbbbbbb" => {"packed":"(ca3)(abc4)(b7)","saved":10}

fn main(input) {
  let packed = ""
  let i = 0
  while i < len(input) {
    let best_len = 0
    let best_count = 0
    for plen in [1, 2, 3] {
      if i + plen <= len(input) {
        let piece = input[i:i + plen]
        let count = 0
        let j = i
        while j + plen <= len(input) and input[j:j + plen] == piece {
          count += 1
          j += plen
        }
        let coverage = count * plen
        if coverage >= 4 and (coverage > best_len * best_count or (coverage == best_len * best_count and plen < best_len)) {
          best_len = plen
          best_count = count
        }
      }
    }
    if best_len > 0 {
      let piece = input[i:i + best_len]
      packed += "(" + piece + str(best_count) + ")"
      i += best_len * best_count
    } else {
      packed += input[i]
      i += 1
    }
  }
  return {"packed": packed, "saved": len(input) - len(packed)}
}
```

### recipe
```
# rules:
#   get thing: take from store, make rest (rule min times to cover)
#   make needs in alphabetical order
#   missing (no rule): note and continue
#   no cycles
# state: store = copy; made = {}; missing = {}
# edges: nothing needed, all missing
example {"store":{"cog":6,"elk":0,"bar":6},"rules":{"elk":{"makes":3,"from":{"dye":2}},"ash":{"makes":2,"from":{"cog":3,"dye":2}},"bar":{"makes":1,"from":{"cog":3}}},"want":["ash",2]} => {"runs":{"ash":1},"missing":{"dye":2}}
example {"store":{"cog":1},"rules":{"elk":{"makes":1,"from":{"cog":3,"ash":1}},"ash":{"makes":1,"from":{"bar":2,"dye":1}},"bar":{"makes":2,"from":{"cog":3}}},"want":["elk",1]} => {"runs":{"bar":1,"ash":1,"elk":1},"missing":{"cog":5,"dye":1}}

fn get_thing(thing, need, store, rules, made, missing) {
  let have = store[thing] ?? 0
  if have >= need {
    store[thing] -= need
    return
  }
  let still_need = need - have
  store[thing] = 0
  if thing not in rules {
    missing[thing] = (missing[thing] ?? 0) + still_need
    return
  }
  let rule = rules[thing]
  let makes = rule["makes"]
  let from = rule["from"]
  let runs = (still_need + makes - 1) / makes
  made[thing] = (made[thing] ?? 0) + runs
  for inp, cnt in from {
    get_thing(inp, runs * cnt, store, rules, made, missing)
  }
  store[thing] += runs * makes - still_need
}

fn main(input) {
  let store = copy(input["store"])
  let rules = input["rules"]
  let want = input["want"]
  let made = {}
  let missing = {}
  let thing, need = want
  get_thing(thing, need, store, rules, made, missing)
  return {"runs": made, "missing": missing}
}
```

### shifts
```
# rules:
#   22:00-06:00 is night time
#   shift > 6h: first 30 min unpaid
#   paid min: 1 normally, 2 if night
#   > 8 paid hours: each min after 480 earns +1
#   end when shift reaches next day
# state: pay_list = []; total_paid = 0
# edges: short shift, all night, crossing midnight
example [["22:45","17:00"],["04:15","13:45"],["04:00","13:00"]] => {"pay":[2055,675,630],"total":"35:15"}
example [["15:00","14:15"],["13:15","01:00"],["06:00","03:07"]] => {"pay":[2730,1050,2301],"total":"54:37"}

fn minute_value(h, m) {
  return h * 60 + m
}

fn main(input) {
  let pay_list = []
  let total_paid = 0
  for shift in input {
    let start_str, end_str = shift
    let start_h, start_m = int(start_str[0:2]), int(start_str[3:5])
    let end_h, end_m = int(end_str[0:2]), int(end_str[3:5])
    let start_min = minute_value(start_h, start_m)
    let end_min = minute_value(end_h, end_m)
    if end_min <= start_min {
      end_min += 24 * 60
    }
    let shift_len = end_min - start_min
    let unpaid = shift_len > 6 * 60 ? 30 : 0
    let paid_time = shift_len - unpaid
    let pay = 0
    let pos = start_min + unpaid
    for i in range(0, paid_time) {
      let is_night = (pos >= 22 * 60 or pos < 6 * 60)
      let rate = is_night ? 2 : 1
      if i >= 8 * 60 {
        rate += 1
      }
      pay += rate
      pos += 1
      if pos >= 24 * 60 {
        pos -= 24 * 60
      }
    }
    push(pay_list, pay)
    total_paid += paid_time
  }
  let hours = total_paid / 60
  let minutes = total_paid % 60
  return {"pay": pay_list, "total": str(hours) + ":" + pad(minutes, 2, " ")}
}
```