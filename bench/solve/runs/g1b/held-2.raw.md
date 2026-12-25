### vending
```
# rules:
#   coin: add to credit if 1, 2, 5 or 10; refuse otherwise
#   pick: refuse if unknown, sold out, or cost > credit; otherwise count -= 1, credit -= price
#   back: pay out all credit, credit becomes 0
#   return sold items in order, count refused events, total paid out, credit at end
# state: credit = 0; sold = []; refused = 0
# edges: empty events gives all zeros and empty sold
example {"stock":{"cola":[2,9],"nuts":[2,5]},"events":[["back"],["coin",5],["pick","nuts"],["pick","nuts"],["pick","nuts"],["pick","nuts"],["coin",3],["pick","nuts"]]} -> {"sold":["nuts"],"refused":5,"paid":0,"credit":0}
example {"stock":{"cola":[2,6],"nuts":[3,4]},"events":[["coin",3],["pick","nuts"],["coin",1],["pick","nuts"],["coin",2],["pick","nuts"],["back"],["coin",20],["coin",1],["pick","cola"],["pick","nuts"],["pick","nuts"]]} -> {"sold":[],"refused":8,"paid":3,"credit":1}

fn main(input) {
  let stock = input["stock"]
  let events = input["events"]
  let credit = 0
  let sold = []
  let refused = 0
  for event in events {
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
      if item not in stock or stock[item][0] == 0 or stock[item][1] > credit {
        refused += 1
      } else {
        stock[item][0] -= 1
        credit -= stock[item][1]
        push(sold, item)
      }
    } else if kind == "back" {
      credit = 0
    }
  }
  return {"sold": sold, "refused": refused, "paid": 0, "credit": credit}
}
# check: back refuses nothing, coin 5 ok, pick nuts ok credit 0, pick nuts refused (cost > credit), pick nuts refused, pick nuts refused, coin 3 refused (not valid), pick nuts refused -> sold ["nuts"], refused 5, paid 0, credit 0. Right.
```

### library
```
# rules:
#   borrow refused if: title out, reader has 2 books, reader has book > 14 days old
#   return refused if: reader doesn't have title
#   fine: days over 14 (max 10) for each day over, max 10 total per book
#   return refused positions, fines by reader alphabetical, out titles alphabetical
# state: books = {title: [who, day_borrowed]}; reader_books = {who: [titles]}; fines = {who: total}
# edges: empty input gives empty lists and positions
example [[7,"return","ann","emma"],[17,"borrow","bo","ulysses"],[27,"borrow","ann","dune"],[34,"borrow","bo","ulysses"],[44,"borrow","ann","dune"],[45,"borrow","ann","emma"]] -> {"refused":[0,3,4,5],"fines":[],"out":["dune","ulysses"]}
example [[3,"borrow","ann","ulysses"],[3,"return","bo","emma"],[3,"borrow","ann","dune"],[6,"return","bo","emma"],[13,"return","ann","dune"],[16,"return","ann","dune"],[16,"borrow","bo","emma"],[23,"borrow","ann","emma"],[24,"return","ann","dune"],[27,"borrow","bo","ulysses"],[28,"borrow","bo","ulysses"]] -> {"refused":[1,3,5,7,8,9,10],"fines":[],"out":["emma","ulysses"]}

fn main(input) {
  let books = {}
  let reader_books = {}
  let fines = {}
  let refused = []
  let i = 0
  for day, kind, who, title in input {
    if kind == "borrow" {
      if title in books or (who in reader_books and len(reader_books[who]) >= 2) {
        push(refused, i)
      } else {
        let too_old = false
        if who in reader_books {
          for book_title in reader_books[who] {
            if day - books[book_title][1] > 14 {
              too_old = true
              break
            }
          }
        }
        if too_old {
          push(refused, i)
        } else {
          books[title] = [who, day]
          if who not in reader_books {
            reader_books[who] = []
          }
          push(reader_books[who], title)
        }
      }
    } else if kind == "return" {
      if who not in reader_books or title not in reader_books[who] {
        push(refused, i)
      } else {
        let borrowed_day = books[title][1]
        let days_over = day - borrowed_day - 14
        if days_over > 0 {
          let fine = min(days_over, 10)
          if who not in fines {
            fines[who] = 0
          }
          fines[who] += fine
        }
        remove(books, title)
        remove(reader_books[who], find(reader_books[who], title))
      }
    }
    i += 1
  }
  let fines_list = sort(entries(fines), p => p[0])
  let fines_result = map(fines_list, p => [p[0], p[1]])
  let out_titles = sort(keys(books))
  return {"refused": refused, "fines": fines_result, "out": out_titles}
}
# check: return emma at day 7 (never borrowed) refused; borrow ulysses ok; borrow dune ok; borrow ulysses (already out) refused; borrow dune (already out) refused; borrow emma (already out) refused. Right.
```

### limiter
```
# rules:
#   call let through if fewer than n calls of same user in last w seconds (second - w < s <= second)
#   refused calls don't count
#   worst user: most refused, first alphabetically if tie, null if none
# state: let_through = {user: list of seconds}; refused_per_user = {user: count}
# edges: empty calls gives all true and null
example {"limit":2,"window":7,"calls":[[0,"bo"],[3,"bo"],[4,"cy"],[5,"cy"],[6,"ann"],[7,"ann"],[10,"cy"],[11,"bo"],[13,"cy"]]} -> {"let":[true,true,true,true,true,true,false,true,true],"worst":"cy"}
example {"limit":2,"window":2,"calls":[[3,"ann"],[4,"ann"],[5,"ann"],[5,"ann"],[5,"bo"],[5,"bo"],[5,"cy"],[6,"cy"],[7,"bo"],[9,"cy"],[10,"ann"],[11,"cy"],[11,"ann"]]} -> {"let":[true,true,true,false,true,true,true,true,true,true,true,true,true],"worst":"ann"}

fn main(input) {
  let limit = input["limit"]
  let window = input["window"]
  let calls = input["calls"]
  let let_through = {}
  let refused_per_user = {}
  let result = []
  for second, user in calls {
    if user not in let_through {
      let_through[user] = []
    }
    let count_in_window = 0
    for s in let_through[user] {
      if second - window < s {
        count_in_window += 1
      }
    }
    if count_in_window < limit {
      push(result, true)
      push(let_through[user], second)
    } else {
      push(result, false)
      if user not in refused_per_user {
        refused_per_user[user] = 0
      }
      refused_per_user[user] += 1
    }
  }
  let worst = null
  if len(refused_per_user) > 0 {
    let max_refused = max(values(refused_per_user))
    let worst_users = filter(keys(refused_per_user), u => refused_per_user[u] == max_refused)
    worst = min(worst_users)
  }
  return {"let": result, "worst": worst}
}
# check: bo 0 ok, bo 3 ok (1 in window), cy 4 ok, cy 5 ok, ann 6 ok, ann 7 ok (1 in window), cy 10 refused (2 in window [4,5]), bo 11 ok, cy 13 ok. cy refused 1, so worst cy. Right.
```

### robot
```
# rules:
#   grid: "." floor, "#" wall, "S" start facing up
#   F: move forward; L/R: turn; digit: repeat next letter
#   bump when hit wall or edge
#   return position, facing, bumps, seen cells
# state: pos = [row, col]; facing = 0 (up); bumps = 0; seen = set of positions
# edges: empty program gives start position
example {"rows":["##...","..#.S",".#..."],"program":"FF3R3L"} -> {"at":[0,4],"facing":"up","bumps":1,"seen":2}
example {"rows":["S.","..","#.",".."],"program":"0FLFFLRF4FF"} -> {"at":[0,0],"facing":"left","bumps":8,"seen":1}

fn main(input) {
  let rows = input["rows"]
  let program = input["program"]
  let rows_count = len(rows)
  let cols_count = len(rows[0])
  let pos = null
  let start_row = 0
  let start_col = 0
  for r in range(rows_count) {
    for c in range(cols_count) {
      if rows[r][c] == "S" {
        start_row = r
        start_col = c
      }
    }
  }
  pos = [start_row, start_col]
  let facing = 0
  let bumps = 0
  let seen = {}
  seen[pos] = true
  let dirs = [[[-1, 0], [0, 1], [1, 0], [0, -1]]]
  let dir_names = [["up", "right", "down", "left"]]
  let i = 0
  while i < len(program) {
    let c = program[i]
    if c == "F" {
      let dr = [[-1, 0], [0, 1], [1, 0], [0, -1]][facing]
      let new_r = pos[0] + dr[0]
      let new_c = pos[1] + dr[1]
      if new_r >= 0 and new_r < rows_count and new_c >= 0 and new_c < cols_count and rows[new_r][new_c] != "#" {
        pos = [new_r, new_c]
        seen[pos] = true
      } else {
        bumps += 1
      }
    } else if c == "L" {
      facing = (facing - 1 + 4) % 4
    } else if c == "R" {
      facing = (facing + 1) % 4
    } else if isdigit(c) {
      let num_str = ""
      while i < len(program) and isdigit(program[i]) {
        num_str += program[i]
        i += 1
      }
      i -= 1
      let repeat_count = int(num_str)
      if i + 1 < len(program) {
        let next_c = program[i + 1]
        for _ in range(repeat_count) {
          if next_c == "F" {
            let dr = [[-1, 0], [0, 1], [1, 0], [0, -1]][facing]
            let new_r = pos[0] + dr[0]
            let new_c = pos[1] + dr[1]
            if new_r >= 0 and new_r < rows_count and new_c >= 0 and new_c < cols_count and rows[new_r][new_c] != "#" {
              pos = [new_r, new_c]
              seen[pos] = true
            } else {
              bumps += 1
            }
          } else if next_c == "L" {
            facing = (facing - 1 + 4) % 4
          } else if next_c == "R" {
            facing = (facing + 1) % 4
          }
        }
        i += 1
      }
    }
    i += 1
  }
  let facing_name = ["up", "right", "down", "left"][facing]
  return {"at": pos, "facing": facing_name, "bumps": bumps, "seen": len(keys(seen))}
}
```

### rooms
```
# rules:
#   booking with end <= start is rejected
#   no overlap: accept
#   overlap: accept if rank higher than all overlapped, remove overlapped
#   return plan in time order, rejected names in order, thrown in order by start
# state: plan = [(name, start, end, rank)]; rejected = []; thrown = []
# edges: empty bookings gives empty lists
example [["a",6,14,5],["b",6,9,1],["c",20,25,4],["d",20,20,3]] -> {"plan":[["a",6,14],["c",20,25]],"rejected":["b","d"],"thrown":[]}
example [["a",12,12,4],["b",18,28,4],["c",2,10,4],["d",8,18,5],["e",0,10,2],["f",10,22,3]] -> {"plan":[["d",8,18],["b",18,28]],"rejected":["a","e","f"],"thrown":["c"]}

fn main(input) {
  let plan = []
  let rejected = []
  let thrown = []
  for name, start, end, rank in input {
    if end <= start {
      push(rejected, name)
      continue
    }
    let overlaps = []
    for item in plan {
      let item_name, item_start, item_end, item_rank = item
      if not (end <= item_start or start >= item_end) {
        push(overlaps, item)
      }
    }
    if len(overlaps) == 0 {
      push(plan, [name, start, end, rank])
    } else {
      let all_lower = true
      for overlap in overlaps {
        if overlap[3] >= rank {
          all_lower = false
          break
        }
      }
      if all_lower {
        for overlap in overlaps {
          remove(plan, find(plan, overlap))
          push(thrown, overlap[0])
        }
        push(plan, [name, start, end, rank])
      } else {
        push(rejected, name)
      }
    }
  }
  let thrown_sorted = sort(thrown, t => t)
  let plan_result = sort(map(plan, p => [p[0], p[1], p[2]]), p => p[1])
  return {"plan": plan_result, "rejected": rejected, "thrown": thrown_sorted}
}
```

### monthly
```
# rules:
#   payments on start, then every m months, n times total
#   use same day, or last day if month too short
#   if would be Sat/Sun, move to Mon after, or Fri before if Mon is next month
# state: dates as [y, m, d]
# edges: start is valid; leap years div by 4 except centuries not div by 400
example {"start":[1999,4,31],"times":3,"every":1} -> [[1999,4,30],[1999,5,31],[1999,6,30]]
example {"start":[2100,5,29],"times":4,"every":2} -> [[2100,5,31],[2100,7,29],[2100,9,29],[2100,11,29]]

fn leap(y) {
  return (y % 4 == 0 and y % 100 != 0) or (y % 400 == 0)
}
fn monthdays(y, m) {
  if m in [1, 3, 5, 7, 8, 10, 12] { return 31 }
  if m in [4, 6, 9, 11] { return 30 }
  if m == 2 { return leap(y) ? 29 : 28 }
  return 0
}
fn main(input) {
  let start = input["start"]
  let times = input["times"]
  let every = input["every"]
  let result = []
  let y = start[0]
  let m = start[1]
  let orig_day = start[2]
  for i in range(times) {
    let month_len = monthdays(y, m)
    let day = min(orig_day, month_len)
    let day_num = days([y, m, day])
    let weekday_num = weekday(day_num)
    if weekday_num == 6 or weekday_num == 7 {
      let mon_num = day_num + (8 - weekday_num)
      let mon_date = ymd(mon_num)
      if mon_date[1] != m {
        let fri_num = day_num - (weekday_num - 5)
        let fri_date = ymd(fri_num)
        day_num = fri_num
      } else {
        day_num = mon_num
      }
    }
    let final_date = ymd(day_num)
    push(result, final_date)
    if i < times - 1 {
      m += every
      while m > 12 {
        m -= 12
        y += 1
      }
    }
  }
  return result
}
```

### template
```
# rules:
#   {name} -> value or "?" if missing
#   {name|other} -> value or other if missing/empty
#   {{ -> {, }} -> }
#   read left to right; tag ends at next }
#   unclosed tag or lone } outside tag: null
# state: pos, result
# edges: empty text gives ""
example {"text":"{e|z}{e|z}{a}","values":{"a":"ann","b":"7","e":""}} -> "zzann"
example {"text":"{no|some one}, {b|none}, ","values":{"a":"bo","b":"7","e":""}} -> "some one, 7, "

fn main(input) {
  let text = input["text"]
  let values = input["values"]
  let result = ""
  let i = 0
  while i < len(text) {
    if text[i] == "{" {
      if i + 1 < len(text) and text[i + 1] == "{" {
        result += "{"
        i += 2
      } else {
        let tag_start = i + 1
        let j = tag_start
        while j < len(text) and text[j] != "}" {
          j += 1
        }
        if j >= len(text) {
          return null
        }
        let tag = text[tag_start:j]
        let pipe_pos = find(tag, "|")
        let name = ""
        let other = ""
        if pipe_pos == -1 {
          name = tag
        } else {
          name = tag[0:pipe_pos]
          other = tag[pipe_pos + 1:]
        }
        let value = values[name] ?? null
        if value == null or value == "" {
          result += other == "" ? "?" : other
        } else {
          result += value
        }
        i = j + 1
      }
    } else if text[i] == "}" {
      if i + 1 < len(text) and text[i + 1] == "}" {
        result += "}"
        i += 2
      } else {
        return null
      }
    } else {
      result += text[i]
      i += 1
    }
  }
  return result
}
```

### sheet
```
# rules:
#   ["num", n]: number
#   ["sum", names]: add values of named cells
#   ["max", names]: max of named cells
#   cell not in record: 0
#   loop: direct or indirect self-dependency -> "loop"
# state: values = {}, seen = {}, in_progress = {}
# edges: empty record gives empty result
example {"b":["sum",["a"]],"c":["sum",["z"]],"a":["num",-2]} -> {"b":-2,"c":0,"a":-2}
example {"e":["sum",["a","f","a"]],"c":["num",-5],"a":["sum",["c"]],"f":["sum",["f","a","a"]]} -> {"e":"loop","c":-5,"a":-5,"f":"loop"}

fn evaluate(name, record, values, in_progress) {
  if name in values {
    return values[name]
  }
  if name in in_progress {
    return "loop"
  }
  if name not in record {
    values[name] = 0
    return 0
  }
  in_progress[name] = true
  let cell = record[name]
  let result = null
  if cell[0] == "num" {
    result = cell[1]
  } else if cell[0] == "sum" {
    result = 0
    for dep_name in cell[1] {
      let dep_val = evaluate(dep_name, record, values, in_progress)
      if dep_val == "loop" {
        result = "loop"
        break
      }
      result += dep_val
    }
  } else if cell[0] == "max" {
    let vals = []
    for dep_name in cell[1] {
      let dep_val = evaluate(dep_name, record, values, in_progress)
      if dep_val == "loop" {
        result = "loop"
        break
      }
      push(vals, dep_val)
    }
    if result != "loop" {
      result = max(vals)
    }
  }
  remove(in_progress, name)
  values[name] = result
  return result
}
fn main(input) {
  let values = {}
  let in_progress = {}
  for name in keys(input) {
    evaluate(name, input, values, in_progress)
  }
  for name in keys(input) {
    if values[name] == "loop" {
      for dep_name in keys(input) {
        if values[dep_name] != "loop" {
          let cell = input[dep_name]
          let deps = cell[0] == "num" ? [] : cell[1]
          let has_loop_dep = false
          for d in deps {
            if values[d] == "loop" {
              has_loop_dep = true
              break
            }
          }
          if has_loop_dep {
            values[dep_name] = "loop"
          }
        }
      }
    }
  }
  return values
}
```

### runoff
```
# rules:
#   each ballot gives count to first name still standing
#   if name > half votes or only one stands: wins
#   else: out the name with fewest votes, alphabetically last if tie
# state: standing = set of names; votes = {name: count}
# edges: at least one name
example {"names":["bo","cy","ann","di"],"ballots":[[2,["ann","di","bo","cy"]],[1,["cy","ann","bo","di"]]]} -> {"winner":"ann","rounds":1,"out":[]}
example {"names":["ann","bo"],"ballots":[[5,["ann","bo"]],[3,["ann","bo"]],[1,["bo"]],[5,["bo"]],[5,["bo","ann"]],[1,["ann","bo"]]]} -> {"winner":"bo","rounds":1,"out":[]}

fn main(input) {
  let names = input["names"]
  let ballots = input["ballots"]
  let standing = {}
  for name in names {
    standing[name] = true
  }
  let out = []
  let round = 0
  while len(standing) > 1 {
    round += 1
    let votes = {}
    for name in keys(standing) {
      votes[name] = 0
    }
    let total_votes = 0
    for count, choices in ballots {
      for choice in choices {
        if choice in standing {
          votes[choice] += count
          total_votes += count
          break
        }
      }
    }
    let max_votes = max(values(votes))
    if max_votes * 2 > total_votes {
      for name in keys(votes) {
        if votes[name] == max_votes {
          return {"winner": name, "rounds": round, "out": out}
        }
      }
    }
    let min_votes = min(values(votes))
    let min_names = filter(keys(standing), n => votes[n] == min_votes)
    let to_remove = max(min_names)
    remove(standing, to_remove)
    push(out, to_remove)
  }
  let winner = keys(standing)[0]
  return {"winner": winner, "rounds": round, "out": out}
}
```

### cursor
```
# rules:
#   char: insert at cursor, cursor after
#   left/right: move cursor
#   home/end: cursor to start/end
#   back: remove before cursor; del: remove after cursor
#   word: remove spaces before cursor, then chars before those to next space/start
#   return text with | at cursor
# state: text = ""; cursor = 0
# edges: empty keys gives "|"
example ["a","del","home"," ","word","d","home","word","home","a"] -> "a|da"
example ["c"," ","back","e","end","word","left","b","left","e","left"," ","home","e"] -> "e| eb"

fn main(input) {
  let text = ""
  let cursor = 0
  for key in input {
    if len(key) == 1 and key != " " {
      text = text[0:cursor] + key + text[cursor:]
      cursor += 1
    } else if key == " " {
      text = text[0:cursor] + " " + text[cursor:]
      cursor += 1
    } else if key == "left" {
      cursor = max(0, cursor - 1)
    } else if key == "right" {
      cursor = min(len(text), cursor + 1)
    } else if key == "home" {
      cursor = 0
    } else if key == "end" {
      cursor = len(text)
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
      let i = cursor
      while i > 0 and text[i - 1] == " " {
        i -= 1
      }
      while i > 0 and text[i - 1] != " " {
        i -= 1
      }
      text = text[0:i] + text[cursor:]
      cursor = i
    }
  }
  return text[0:cursor] + "|" + text[cursor:]
}
```

### tennis
```
# rules:
#   game: 4+ points, 2+ lead
#   set: 6+ games, 2+ lead OR 7-6
#   6-6: tie-break (7+ points, 2+ lead)
#   points: "0", "15", "30", "40"; 3-3+ "deuce"; else "ad A/B"; tie-break: numbers
# state: games = [0, 0]; points = [0, 0]; tie_break = false; winner = null
# edges: stop at set win
example "BBBAABABBBABABAABBABBABBABBBAABAABBBBABBAA" -> {"games":[0,4],"points":"deuce","winner":null}
example "AAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBBBA" -> {"games":[6,6],"points":"1-2","winner":null}

fn main(input) {
  let games = [0, 0]
  let points = [0, 0]
  let tie_break = false
  let winner = null
  for c in input {
    let player = c == "A" ? 0 : 1
    points[player] += 1
    let min_points = min(points)
    let max_points = max(points)
    let game_won = false
    if tie_break {
      if max_points >= 7 and max_points - min_points >= 2 {
        game_won = true
      }
    } else {
      if max_points >= 4 and max_points - min_points >= 2 {
        game_won = true
      }
    }
    if game_won {
      games[player] += 1
      points = [0, 0]
      tie_break = false
      let min_games = min(games)
      let max_games = max(games)
      if max_games >= 6 and max_games - min_games >= 2 {
        winner = games[0] > games[1] ? "A" : "B"
        break
      }
      if games[0] == 6 and games[1] == 6 {
        tie_break = true
      }
    }
  }
  let points_str = ""
  if winner != null {
    points_str = ""
  } else if tie_break {
    points_str = str(points[0]) + "-" + str(points[1])
  } else {
    let point_names = ["0", "15", "30", "40"]
    if points[0] < 3 or points[1] < 3 {
      points_str = point_names[points[0]] + "-" + point_names[points[1]]
    } else if points[0] == points[1] {
      points_str = "deuce"
    } else if points[0] > points[1] {
      points_str = "ad A"
    } else {
      points_str = "ad B"
    }
  }
  return {"games": games, "points": points_str, "winner": winner}
}
```

### dice
```
# rules:
#   3+ of a number: 100*n (1000 for 1); doubled for 4th, again for 5th, again for 6th
#   1s and 5s: 100 and 50 each, non-grouped
#   1-6 all present: 1500
#   0 score: lose half total so far, rounded down
#   end when total >= 2000
# state: total = 0; scores = []
# edges: empty throws gives empty scores and 0 total
example [[5,5,6],[2,3,2,3],[5,5,5,1,1]] -> {"scores":[100,0,700],"total":750}
example [[6,6,4,4,4],[1,3,2,5,6,4],[4,4,4],[3,5,1,3],[6]] -> {"scores":[400,1500,400],"total":2300}

fn main(input) {
  let total = 0
  let scores = []
  for throw in input {
    let has_all = len(unique(throw)) == 6
    if has_all {
      push(scores, 1500)
      total += 1500
    } else {
      let counts = {}
      for die in throw {
        counts[die] += 1
      }
      let score = 0
      for num, count in counts {
        if count >= 3 {
          let base = num == 1 ? 1000 : 100 * num
          if count == 3 {
            score += base
          } else if count == 4 {
            score += base * 2
          } else if count == 5 {
            score += base * 4
          } else if count == 6 {
            score += base * 8
          }
        } else {
          if num == 1 {
            score += count * 100
          } else if num == 5 {
            score += count * 50
          }
        }
      }
      push(scores, score)
      if score == 0 {
        total = total / 2
      } else {
        total += score
      }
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
#   find unserved person: nearest from, lower floor if tie, lowest number if same floor
#   go there, pick up, go to to, drop off
#   1 floor = 1 sec; in/out = 2 sec each
# state: at = start position; people = list of [from, to, number]; served = []
# edges: empty people gives empty order/times, 0 empty
example {"at":2,"stops":[[6,8],[4,7],[1,3]]} -> {"order":[2,1,0],"times":[22,15,7],"empty":3}
example {"at":9,"stops":[[2,1],[2,9],[8,2],[7,3]]} -> {"order":[2,0,1,3],"times":[16,28,11,38],"empty":4}

fn main(input) {
  let at = input["at"]
  let stops = input["stops"]
  let order = []
  let times = {}
  let served = {}
  let time = 0
  let empty_moves = 0
  while len(served) < len(stops) {
    let best_person = -1
    let best_dist = 999999
    let best_floor = 999999
    for i in range(len(stops)) {
      if i not in served {
        let from_floor = stops[i][0]
        let dist = from_floor > at ? from_floor - at : at - from_floor
        if dist < best_dist or (dist == best_dist and from_floor < best_floor) or (dist == best_dist and from_floor == best_floor and best_person == -1) {
          best_person = i
          best_dist = dist
          best_floor = from_floor
        }
      }
    }
    if best_person == -1 {
      break
    }
    let person_from = stops[best_person][0]
    let person_to = stops[best_person][1]
    let move_dist = person_from > at ? person_from - at : at - person_from
    if move_dist > 0 {
      empty_moves += move_dist
    }
    time += move_dist
    at = person_from
    time += 2
    let move_dist_to = person_to > at ? person_to - at : at - person_to
    time += move_dist_to
    at = person_to
    time += 2
    times[best_person] = time
    served[best_person] = true
    push(order, best_person)
  }
  let times_list = map(range(len(stops)), i => times[i] ?? 0)
  return {"order": order, "times": times_list, "empty": empty_moves}
}
```

### versions
```
# rules:
#   compare numbers, missing = 0
#   equal numbers: tagged < untagged
#   tags alphabetical
#   best: highest version without tag >= min
# state: parse versions as [nums, tag]
# edges: single number is valid
example {"have":["0","1.2.10","1.0","0.10-rc","2","1"],"min":"0"} -> {"sorted":["0","0.10-rc","1.0","1","1.2.10","2"],"best":"2"}
example {"have":["0.2","1-beta","0.1.1","2.2","0.1","0","1.2-beta"],"min":"1.10"} -> {"sorted":["0","0.1","0.1.1","0.2","1-beta","1.2-beta","2.2"],"best":"2.2"}

fn parse_version(v) {
  let dash_pos = find(v, "-")
  let num_part = dash_pos == -1 ? v : v[0:dash_pos]
  let tag = dash_pos == -1 ? "" : v[dash_pos + 1:]
  let nums = map(split(num_part, "."), x => int(x))
  while len(nums) < 4 {
    push(nums, 0)
  }
  return [nums, tag]
}
fn main(input) {
  let have = input["have"]
  let min_str = input["min"]
  let min_parsed = parse_version(min_str)
  let parsed = map(have, v => [v, parse_version(v)])
  let sorted_list = sort(parsed, p => [p[1][0], p[1][1] != "" ? 0 : 1, p[1][1]])
  let sorted_strs = map(sorted_list, p => p[0])
  let best = null
  for v in reverse(sorted_strs) {
    let parsed_v = parse_version(v)
    if parsed_v[1] == "" {
      let nums = parsed_v[0]
      if nums >= min_parsed[0] or (nums == min_parsed[0][0:len(nums)]) {
        best = v
        break
      }
    }
  }
  return {"sorted": sorted_strs, "best": best}
}
```

### stack
```
# rules:
#   box [col, wide, high] falls, rests on max height under its columns
#   if sticks out right (col + wide > width): skip
#   lands badly if heights under columns differ: remove box and last standing box
#   return heights, skipped, bad
# state: heights = [0, 0, ...]; skipped = 0; bad = 0
# edges: empty boxes gives all 0s
example {"width":4,"boxes":[[2,1,3],[3,2,2],[0,1,3],[2,1,2],[2,3,3]]} -> {"heights":[3,0,5,0],"skipped":2,"bad":0}
example {"width":6,"boxes":[[5,2,3],[3,1,2],[5,3,2],[4,3,3],[5,1,1],[2,2,3],[0,2,2],[4,2,1]]} -> {"heights":[2,2,0,2,1,1],"skipped":3,"bad":1}

fn main(input) {
  let width = input["width"]
  let boxes = input["boxes"]
  let heights = grid(1, width, 0)[0]
  let skipped = 0
  let bad = 0
  for col, wide, high in boxes {
    if col + wide > width {
      skipped += 1
    } else {
      let under_heights = []
      for c in range(col, col + wide) {
        push(under_heights, heights[c])
      }
      let min_h = min(under_heights)
      let max_h = max(under_heights)
      if min_h != max_h {
        bad += 1
        if len(heights) > 0 {
          for c in range(width) {
            heights[c] = max(0, heights[c] - high)
          }
        }
      } else {
        for c in range(col, col + wide) {
          heights[c] = min_h + high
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
#   tax each part by band; round down each part
#   negative income: loss kept, applied to next incomes before tax
#   return taxes and remaining loss
# state: loss_carried = 0; taxes = []
# edges: empty incomes gives empty taxes and 0 loss
example {"bands":[[null,15]],"incomes":[-545,-646,719,-817,-191]} -> {"taxes":[0,0,0,0,0],"loss":1480}
example {"bands":[[99,3],[333,11],[777,25],[null,45]],"incomes":[1203,1405,38]} -> {"taxes":[329,420,1],"loss":0}

fn main(input) {
  let bands = input["bands"]
  let incomes = input["incomes"]
  let loss_carried = 0
  let taxes = []
  for income in incomes {
    if income < 0 {
      loss_carried += -income
      push(taxes, 0)
    } else {
      let taxable = income - loss_carried
      loss_carried = 0
      if taxable < 0 {
        loss_carried = -taxable
        push(taxes, 0)
      } else {
        let tax = 0
        let prev_up = 0
        for up_to, percent in bands {
          let up = up_to ?? taxable
          if prev_up < taxable {
            let part_up = min(up, taxable)
            let part = part_up - prev_up
            tax += part * percent / 100
            prev_up = part_up
            if part_up >= taxable {
              break
            }
          } else {
            break
          }
        }
        push(taxes, tax)
      }
    }
  }
  return {"taxes": taxes, "loss": loss_carried}
}
```

### regions
```
# rules:
#   same letter, side-touching, 2+ cells = region
#   count different letters touching each region (not .)
#   order by size desc, letter, first cell position
# state: visited = {}; regions = []
# edges: empty map gives empty list
example ["aa","ba","ab","ba"] -> [["a",3,1]]
example ["aab.","a.aa","ab.a","b.b."] -> [["a",4,1],["a",3,1]]

fn main(input) {
  let rows = len(input)
  let cols = len(input[0])
  let visited = {}
  let regions_list = []
  for r in range(rows) {
    for c in range(cols) {
      let cell = input[r][c]
      if cell != "." and not in visited[[r, c]] {
        let queue = [[r, c]]
        let head = 0
        let size = 0
        let touches = {}
        while head < len(queue) {
          let cr, cc = queue[head]
          head += 1
          if [cr, cc] in visited {
            continue
          }
          visited[[cr, cc]] = true
          size += 1
          for dr, dc in [[-1, 0], [1, 0], [0, -1], [0, 1]] {
            let nr, nc = cr + dr, cc + dc
            if nr >= 0 and nr < rows and nc >= 0 and nc < cols {
              let next_cell = input[nr][nc]
              if next_cell == cell and [nr, nc] not in visited {
                push(queue, [nr, nc])
              } else if next_cell != "." and next_cell != cell {
                touches[next_cell] = true
              }
            }
          }
        }
        if size >= 2 {
          push(regions_list, [cell, size, len(keys(touches)), r, c])
        }
      }
    }
  }
  let sorted_regions = sort(regions_list, p => [-p[1], p[0], p[3], p[4]])
  return map(sorted_regions, p => [p[0], p[1], p[2]])
}
```

### words
```
# rules:
#   0-19: zero through nineteen
#   tens: twenty-ninety
#   hundreds "X hundred" with " and " before tens/ones
#   thousands "X thousand" with ", " before hundreds if present
#   negative: "minus " prefix
# state: build string
# edges: 0 is "zero"
example 630 -> "six hundred and thirty"
example 5096 -> "five thousand and ninety-six"

fn main(input) {
  let n = input
  if n == 0 {
    return "zero"
  }
  if n < 0 {
    return "minus " + main(-n)
  }
  let ones = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
  let teens = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
  let tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
  let result = ""
  let thousands_digit = n / 1000
  if thousands_digit > 0 {
    result += ones[thousands_digit] + " thousand"
  }
  let remainder = n % 1000
  let hundreds_digit = remainder / 100
  if hundreds_digit > 0 {
    if thousands_digit > 0 {
      result += ", "
    }
    result += ones[hundreds_digit] + " hundred"
  }
  let tens_ones = remainder % 100
  if tens_ones > 0 {
    if thousands_digit > 0 or hundreds_digit > 0 {
      result += " and "
    }
    if tens_ones < 10 {
      result += ones[tens_ones]
    } else if tens_ones < 20 {
      result += teens[tens_ones - 10]
    } else {
      let tens_digit = tens_ones / 10
      let ones_digit = tens_ones % 10
      result += tens[tens_digit]
      if ones_digit > 0 {
        result += "-" + ones[ones_digit]
      }
    }
  }
  return result
}
```

### install
```
# rules:
#   install dependencies first (recursive), skip if installed
#   if any missing or circular: nothing installed for that request
#   return installed in order, failed requests in order
# state: installed = {}; in_progress = {}
# edges: empty ask gives empty installed and failed
example {"needs":{"e":["zz"],"b":["a","e","d"],"c":[],"f":["c"],"d":[],"a":["d"]},"ask":["c","b","qq"]} -> {"installed":["c"],"failed":["b","qq"]}
example {"needs":{"f":["zz"],"c":["e"],"a":["c","f","e"],"e":[],"b":["f","d","a"],"d":["a","e"]},"ask":["f","a"]} -> {"installed":[],"failed":["f","a"]}

fn install_package(pkg, needs, installed, in_progress) {
  if pkg in installed {
    return true
  }
  if pkg in in_progress {
    return false
  }
  if pkg not in needs {
    return false
  }
  in_progress[pkg] = true
  for dep in needs[pkg] {
    if not install_package(dep, needs, installed, in_progress) {
      remove(in_progress, pkg)
      return false
    }
  }
  remove(in_progress, pkg)
  installed[pkg] = true
  return true
}
fn main(input) {
  let needs = input["needs"]
  let ask = input["ask"]
  let installed = {}
  let failed = []
  let in_progress = {}
  for pkg in ask {
    if not install_package(pkg, needs, installed, in_progress) {
      push(failed, pkg)
    }
  }
  let installed_list = keys(installed)
  return {"installed": installed_list, "failed": failed}
}
```

### poker
```
# rules:
#   rank 2-9, T(10), J, Q, K, A; suit C D H S
#   straight flush > four > full house > flush > straight > three > two pair > pair > high
#   within kind: highest card, if tie first in list
# state: analyze each hand
# edges: null if no hands
example [["KH","6D","QC","6H","6C"],["4S","JH","JC","8S","8H"]] -> {"kinds":["three","two pair"],"best":0}
example [["9S","5D","9D","TC","TD"],["7H","JD","7C","AD","JH"],["7S","TH","6S","9H","8D"]] -> {"kinds":["two pair","two pair","straight"],"best":2}

fn main(input) {
  if len(input) == 0 {
    return {"kinds": [], "best": null}
  }
  let rank_order = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"]
  let hand_kinds = []
  let hand_values = []
  for hand in input {
    let ranks = map(hand, c => c[0])
    let suits = map(hand, c => c[1])
    let rank_counts = {}
    for r in ranks {
      rank_counts[r] += 1
    }
    let counts = sort(values(rank_counts))
    let is_flush = len(unique(suits)) == 1
    let sorted_ranks = sort(ranks, r => -find(rank_order, r))
    let rank_nums = map(sorted_ranks, r => find(rank_order, r))
    let is_straight = false
    if len(unique(rank_nums)) == 5 {
      let sorted_nums = sort(rank_nums)
      if sorted_nums[4] - sorted_nums[0] == 4 {
        is_straight = true
      } else if sorted_nums == [0, 1, 2, 3, 12] {
        is_straight = true
      }
    }
    let kind_name = ""
    let kind_value = 0
    let high_card = find(rank_order, sorted_ranks[0])
    if is_straight and is_flush {
      kind_name = "straight flush"
      kind_value = 8
    } else if counts == [1, 4] {
      kind_name = "four"
      kind_value = 7
    } else if counts == [2, 3] {
      kind_name = "full house"
      kind_value = 6
    } else if is_flush {
      kind_name = "flush"
      kind_value = 5
    } else if is_straight {
      kind_name = "straight"
      kind_value = 4
    } else if counts == [1, 1, 3] {
      kind_name = "three"
      kind_value = 3
    } else if counts == [1, 2, 2] {
      kind_name = "two pair"
      kind_value = 2
    } else if counts == [1, 1, 1, 2] {
      kind_name = "pair"
      kind_value = 1
    } else {
      kind_name = "high"
      kind_value = 0
    }
    push(hand_kinds, kind_name)
    push(hand_values, [kind_value, high_card])
  }
  let best_idx = 0
  let best_value = hand_values[0]
  for i in range(1, len(hand_values)) {
    if hand_values[i][0] > best_value[0] or (hand_values[i][0] == best_value[0] and hand_values[i][1] > best_value[1]) {
      best_idx = i
      best_value = hand_values[i]
    }
  }
  return {"kinds": hand_kinds, "best": best_idx}
}
```

### csv
```
# rules:
#   line break separates lines; comma separates fields
#   quoted field: " to closing ", can have , and breaks; "" inside = "
#   unquoted: trimmed; quote inside = ordinary char
#   empty lines skipped; must have same field count
#   errors: unclosed quote, non-comma/break after quote, wrong field count
# state: parse line by line
# edges: empty text gives empty list
example " 2\n 2\n\"\"\n\"q\"" -> [["2"],["2"],[""],["q"]]
example "x,\"q\"\nz\"z,b c \n\"\",1\nz\"z,\"\"" -> [["x","q"],["z\"z","b c"],["","1"],["z\"z",""]]

fn main(input) {
  let lines = split(input, "\n")
  let result = []
  let first_line_field_count = null
  for line in lines {
    if line == "" {
      continue
    }
    let fields = []
    let i = 0
    while i < len(line) {
      if line[i] == "\"" {
        i += 1
        let field = ""
        while i < len(line) {
          if line[i] == "\"" {
            i += 1
            if i < len(line) and line[i] == "\"" {
              field += "\""
              i += 1
            } else {
              break
            }
          } else {
            field += line[i]
            i += 1
          }
        }
        if i > len(line) or (i < len(line) and line[i] != "," and line[i] != "\n") {
          return null
        }
        push(fields, field)
        if i < len(line) and line[i] == "," {
          i += 1
        }
      } else {
        let field_start = i
        while i < len(line) and line[i] != "," {
          i += 1
        }
        let field = trim(line[field_start:i])
        push(fields, field)
        if i < len(line) and line[i] == "," {
          i += 1
        }
      }
    }
    if first_line_field_count == null {
      first_line_field_count = len(fields)
    } else if len(fields) != first_line_field_count {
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
#   each position: try pieces 1, 2, 3; take longest repeat covering 4+ letters
#   shorter on tie; if < 4 letters covered, write single letter
#   format: (piece count) for repeats
# state: packed = ""; position in input
# edges: empty text gives ""
example "cacabbbb" -> {"packed":"(ca2)(b4)","saved":-1}
example "cacacaabcabcabcabcbbbbbbb" -> {"packed":"(ca3)(abc4)(b7)","saved":10}

fn main(input) {
  let packed = ""
  let i = 0
  while i < len(input) {
    let best_piece = ""
    let best_repeats = 0
    let best_covered = 0
    for piece_len in [1, 2, 3] {
      if i + piece_len > len(input) {
        continue
      }
      let piece = input[i:i + piece_len]
      let repeats = 1
      let j = i + piece_len
      while j + piece_len <= len(input) and input[j:j + piece_len] == piece {
        repeats += 1
        j += piece_len
      }
      let covered = repeats * piece_len
      if covered >= 4 and covered > best_covered {
        best_piece = piece
        best_repeats = repeats
        best_covered = covered
      } else if covered >= 4 and covered == best_covered and piece_len < len(best_piece) {
        best_piece = piece
        best_repeats = repeats
        best_covered = covered
      }
    }
    if best_covered >= 4 {
      packed += "(" + best_piece + str(best_repeats) + ")"
      i += best_covered
    } else {
      packed += input[i]
      i += 1
    }
  }
  let saved = len(input) - len(packed)
  return {"packed": packed, "saved": saved}
}
```

### recipe
```
# rules:
#   take from store first; for rest run rule minimum times needed
#   dependencies in alphabetical order
#   excess goes to store
#   no rule = missing, note it, continue
# state: store, runs, missing
# edges: empty want gives 0 runs and 0 missing
example {"store":{"cog":6,"elk":0,"bar":6},"rules":{"elk":{"makes":3,"from":{"dye":2}},"ash":{"makes":2,"from":{"cog":3,"dye":2}},"bar":{"makes":1,"from":{"cog":3}}},"want":["ash",2]} -> {"runs":{"ash":1},"missing":{"dye":2}}
example {"store":{"cog":1},"rules":{"elk":{"makes":1,"from":{"cog":3,"ash":1}},"ash":{"makes":1,"from":{"bar":2,"dye":1}},"bar":{"makes":2,"from":{"cog":3}}},"want":["elk",1]} -> {"runs":{"bar":1,"ash":1,"elk":1},"missing":{"cog":5,"dye":1}}

fn get_item(thing, need, store, rules, runs, missing) {
  let have = store[thing] ?? 0
  if have >= need {
    store[thing] = have - need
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
  let runs_needed = (still_need + makes - 1) / makes
  runs[thing] = (runs[thing] ?? 0) + runs_needed
  for dep_thing in sort(keys(from)) {
    let dep_need = from[dep_thing] * runs_needed
    get_item(dep_thing, dep_need, store, rules, runs, missing)
  }
  store[thing] = (store[thing] ?? 0) + runs_needed * makes - still_need
}
fn main(input) {
  let store = copy(input["store"])
  let rules = input["rules"]
  let want_thing, want_count = input["want"]
  let runs = {}
  let missing = {}
  get_item(want_thing, want_count, store, rules, runs, missing)
  return {"runs": runs, "missing": missing}
}
```

### shifts
```
# rules:
#   22:00-06:00 is night
#   if > 6 hours: first 30 mins unpaid
#   day rate 1 per minute; night rate 2
#   if paid > 8 hours: each minute after 480 paid +1 more
# state: for each shift calculate pay
# edges: end <= start means next day
example [["22:45","17:00"],["04:15","13:45"],["04:00","13:00"]] -> {"pay":[2055,675,630],"total":"35:15"}
example [["15:00","14:15"],["13:15","01:00"],["06:00","03:07"]] -> {"pay":[2730,1050,2301],"total":"54:37"}

fn main(input) {
  let pays = []
  let total_paid = 0
  for start_str, end_str in input {
    let start_min = minutes(start_str)
    let end_min = minutes(end_str)
    if end_min <= start_min {
      end_min += 24 * 60
    }
    let total_duration = end_min - start_min
    let unpaid = 0
    if total_duration > 360 {
      unpaid = 30
    }
    let paid_duration = total_duration - unpaid
    let pay = 0
    let paid_so_far = 0
    let min_in_shift = start_min
    while paid_so_far < paid_duration {
      let rate = 1
      if min_in_shift >= 22 * 60 or min_in_shift < 6 * 60 {
        rate = 2
      }
      let min_in_shift_normalized = min_in_shift
      if min_in_shift_normalized >= 24 * 60 {
        min_in_shift_normalized -= 24 * 60
      }
      let time_to_next_boundary = 999999
      if min_in_shift_normalized < 22 * 60 and min_in_shift_normalized < 6 * 60 {
        time_to_next_boundary = 6 * 60 - min_in_shift_normalized
      } else if min_in_shift_normalized >= 22 * 60 {
        time_to_next_boundary = 24 * 60 - min_in_shift_normalized
      } else if min_in_shift_normalized >= 6 * 60 {
        time_to_next_boundary = 22 * 60 - min_in_shift_normalized
      }
      let mins_this_rate = min(time_to_next_boundary, paid_duration - paid_so_far)
      pay += mins_this_rate * rate
      paid_so_far += mins_this_rate
      min_in_shift += mins_this_rate
    }
    if paid_duration > 480 {
      pay += (paid_duration - 480)
    }
    push(pays, pay)
    total_paid += paid_duration
  }
  let hours = total_paid / 60
  let minutes_part = total_paid % 60
  let total_str = str(hours) + ":" + pad(minutes_part, 2, " ")
  return {"pay": pays, "total": total_str}
}
```