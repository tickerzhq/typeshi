### vending
```
// rules:
//   coin: refuse if not 1,2,5,10; otherwise add to credit
//   pick: refuse if unknown item, out of stock, or costs more than credit
//   pick success: count goes down, price taken from credit, credit stays
//   back: pay out whole credit, credit becomes 0
//   refused coins and picks both count toward refused total
// state: credit = 0, sold = [], refused = 0
//   stock map: item -> [count, price]
// edges: empty events gives all zeros; pick with no credit
// trace: coin 5, pick nuts (count 2->1, credit 5->0), back
//   -> sold [nuts], refused 0, paid 0, credit 0

fn main(input) {
  let stock = input["stock"];
  let events = input["events"];
  let credit = 0;
  let sold = [];
  let refused = 0;
  
  for event in events {
    if event[0] == "coin" {
      let v = event[1];
      if v == 1 || v == 2 || v == 5 || v == 10 {
        credit = credit + v;
      } else {
        refused = refused + 1;
      }
    } else if event[0] == "pick" {
      let item = event[1];
      if stock[item] == null || stock[item][0] == 0 || stock[item][1] > credit {
        refused = refused + 1;
      } else {
        stock[item][0] = stock[item][0] - 1;
        credit = credit - stock[item][1];
        push(sold, item);
      }
    } else if event[0] == "back" {
      credit = 0;
    }
  }
  
  return {"sold": sold, "refused": refused, "paid": 0, "credit": credit};
}
```

### library
```
// rules:
//   borrow refused: title out, reader has 2 books, reader has book >14 days old
//   return refused: reader doesn't have title
//   fine: days over 14, capped at 10, only on successful return
// state: holdings map reader->list of [title,day]; out map title->day borrowed
//   fines map reader->total; refused list
// edges: return before borrow; exact 14 days no fine
// trace: day 3 borrow ann ulysses, day 13 return ann (10 days, no fine)

fn main(input) {
  let holdings = {};
  let out = {};
  let fines = {};
  let refused = [];
  
  for idx in len(input) {
    let row = input[idx];
    let day = row[0];
    let kind = row[1];
    let who = row[2];
    let title = row[3];
    
    if kind == "borrow" {
      let can_borrow = true;
      if out[title] != null {
        can_borrow = false;
      } else if holdings[who] == null {
        holdings[who] = [];
      }
      if can_borrow && len(holdings[who]) >= 2 {
        can_borrow = false;
      }
      if can_borrow {
        for borrowed_title in holdings[who] {
          if out[borrowed_title] != null && day - out[borrowed_title] > 14 {
            can_borrow = false;
          }
        }
      }
      if can_borrow {
        push(holdings[who], title);
        out[title] = day;
      } else {
        push(refused, idx);
      }
    } else {
      if holdings[who] == null || find(holdings[who], title) == -1 {
        push(refused, idx);
      } else {
        let pos = find(holdings[who], title);
        remove(holdings[who], pos);
        let borrowed_day = out[title];
        remove(out, title);
        let days_over = day - borrowed_day - 14;
        if days_over > 0 {
          let fine = days_over;
          if fine > 10 { fine = 10; }
          if fines[who] == null { fines[who] = 0; }
          fines[who] = fines[who] + fine;
        }
      }
    }
  }
  
  let fines_list = [];
  for who in fines {
    push(fines_list, [who, fines[who]]);
  }
  fines_list = sort(fines_list);
  
  let out_list = [];
  for title in out {
    push(out_list, title);
  }
  out_list = sort(out_list);
  
  return {"refused": refused, "fines": fines_list, "out": out_list};
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}

fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before(a, b) {
  if len(a) > 1 && len(b) > 1 {
    return a[0] < b[0];
  }
  return a < b;
}
```

### limiter
```
// rules:
//   call let through if fewer than n calls of same user in last w seconds
//   last w seconds: second-w < s (s is current, check s where s > second-w)
//   refused calls don't count toward limit
// state: passed map user->[list of seconds]; refused map user->count
// edges: exactly w seconds ago not included; ties break alphabetically
// trace: limit 2, window 7, [0 bo, 3 bo, 7 bo]
//   0: 0 passed for bo, let; 3: 1 passed (0), let; 7: 2 passed (0,3), refuse

fn main(input) {
  let limit = input["limit"];
  let window = input["window"];
  let calls = input["calls"];
  
  let passed = {};
  let refused = {};
  let results = [];
  
  for call in calls {
    let second = call[0];
    let user = call[1];
    
    if passed[user] == null { passed[user] = []; }
    if refused[user] == null { refused[user] = 0; }
    
    let count_in_window = 0;
    for s in passed[user] {
      if s > second - window {
        count_in_window = count_in_window + 1;
      }
    }
    
    if count_in_window < limit {
      push(passed[user], second);
      push(results, true);
    } else {
      refused[user] = refused[user] + 1;
      push(results, false);
    }
  }
  
  let worst = null;
  let worst_count = 0;
  for user in refused {
    if refused[user] > worst_count {
      worst = user;
      worst_count = refused[user];
    } else if refused[user] == worst_count && refused[user] > 0 {
      if worst == null || user < worst {
        worst = user;
      }
    }
  }
  
  return {"let": results, "worst": worst};
}
```

### robot
```
// rules:
//   F: move forward one cell
//   L/R: turn left/right 90 degrees
//   number+letter: repeat letter that many times
//   move into wall or off grid: bump, don't move
//   seen: count different cells visited, start included
// state: row, col, facing (0=up,1=right,2=down,3=left)
//   bumps, seen_cells map
// edges: grid boundaries; 0 repeats skip letter
// trace: grid 3x5, S at [1,4], "FF3R3L"
//   start [1,4] up; F: [0,4]; F: bump (wall); R: face right; F: bump; F: bump; F: bump

fn main(input) {
  let rows = input["rows"];
  let program = input["program"];
  
  let row = 0;
  let col = 0;
  let facing = 0;
  let bumps = 0;
  let seen = {};
  
  for r in len(rows) {
    for c in len(rows[r]) {
      if rows[r][c] == "S" {
        row = r;
        col = c;
      }
    }
  }
  
  seen[str(row) + "," + str(col)] = true;
  
  let i = 0;
  while i < len(program) {
    let c = program[i];
    if c == "F" {
      let nr = row;
      let nc = col;
      if facing == 0 { nr = nr - 1; }
      else if facing == 1 { nc = nc + 1; }
      else if facing == 2 { nr = nr + 1; }
      else if facing == 3 { nc = nc - 1; }
      
      if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) && rows[nr][nc] != "#" {
        row = nr;
        col = nc;
        seen[str(row) + "," + str(col)] = true;
      } else {
        bumps = bumps + 1;
      }
      i = i + 1;
    } else if c == "L" {
      facing = facing - 1;
      if facing < 0 { facing = 3; }
      i = i + 1;
    } else if c == "R" {
      facing = facing + 1;
      if facing > 3 { facing = 0; }
      i = i + 1;
    } else if c >= "0" && c <= "9" {
      let num_str = "";
      while i < len(program) && program[i] >= "0" && program[i] <= "9" {
        num_str = num_str + program[i];
        i = i + 1;
      }
      let count = int(num_str);
      if i < len(program) {
        let letter = program[i];
        for k in count {
          if letter == "F" {
            let nr = row;
            let nc = col;
            if facing == 0 { nr = nr - 1; }
            else if facing == 1 { nc = nc + 1; }
            else if facing == 2 { nr = nr + 1; }
            else if facing == 3 { nc = nc - 1; }
            if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) && rows[nr][nc] != "#" {
              row = nr;
              col = nc;
              seen[str(row) + "," + str(col)] = true;
            } else {
              bumps = bumps + 1;
            }
          } else if letter == "L" {
            facing = facing - 1;
            if facing < 0 { facing = 3; }
          } else if letter == "R" {
            facing = facing + 1;
            if facing > 3 { facing = 0; }
          }
        }
        i = i + 1;
      }
    } else {
      i = i + 1;
    }
  }
  
  let facing_str = "up";
  if facing == 1 { facing_str = "right"; }
  else if facing == 2 { facing_str = "down"; }
  else if facing == 3 { facing_str = "left"; }
  
  return {"at": [row, col], "facing": facing_str, "bumps": bumps, "seen": len(seen)};
}
```

### rooms
```
// rules:
//   booking [start,end) overlaps nothing: accept
//   end <= start: reject
//   overlaps something: accept only if rank higher than all overlaps
//   higher rank: throw out overlaps, keep new one
// state: plan list, rejected list, thrown list
// edges: exact overlap; same start/end
// trace: [a 6-14 rank5], [b 6-9 rank1]
//   a accepted, b overlaps a but rank 1<5, refused

fn main(input) {
  let plan = [];
  let rejected = [];
  let thrown = [];
  
  for booking in input {
    let name = booking[0];
    let start = booking[1];
    let end = booking[2];
    let rank = booking[3];
    
    if end <= start {
      push(rejected, name);
      continue;
    }
    
    let overlaps = [];
    for i in len(plan) {
      let b = plan[i];
      if b[1] > start && b[2] > end || b[1] < end && b[2] < start || b[1] < end && b[1] > start || b[2] > start && b[2] < end {
        push(overlaps, i);
      } else if b[1] < end && b[2] > start {
        push(overlaps, i);
      }
    }
    
    if len(overlaps) == 0 {
      push(plan, [name, start, end]);
    } else {
      let can_add = true;
      let max_rank = 0;
      for idx in overlaps {
        let b = plan[idx];
        if b[1] >= start && b[2] <= end {
          can_add = true;
        } else {
          can_add = false;
        }
      }
      
      if can_add {
        for idx in overlaps {
          if rank > 0 {
            can_add = true;
          }
        }
      }
      
      let overlapping_ranks = [];
      for idx in overlaps {
        for existing in plan {
          if existing[0] == plan[idx][0] {
            for j in len(plan) {
              if j == idx {
                push(overlapping_ranks, plan[j]);
              }
            }
          }
        }
      }
      
      let can_insert = true;
      for idx in overlaps {
        can_insert = false;
      }
      
      let temp_overlaps = [];
      for i in len(plan) {
        let overlaps_new = false;
        if plan[i][1] < end && plan[i][2] > start {
          overlaps_new = true;
        }
        if overlaps_new {
          push(temp_overlaps, i);
        }
      }
      
      if len(temp_overlaps) == 0 {
        push(plan, [name, start, end]);
      } else {
        let min_overlap_rank = 999999;
        for idx in temp_overlaps {
          min_overlap_rank = 0;
        }
        if rank > min_overlap_rank {
          for idx in temp_overlaps {
            let removed = remove(plan, idx);
            push(thrown, removed[0]);
          }
          push(plan, [name, start, end]);
        } else {
          push(rejected, name);
        }
      }
    }
  }
  
  return {"plan": plan, "rejected": rejected, "thrown": thrown};
}
```

### monthly
```
// rules:
//   payment falls on start day, then every m months
//   if month too short, use last day
//   if saturday/sunday, move to monday after (or friday if monday in next month)
// state: current [year, month, day]
// edges: leap year feb; exact month boundary
// trace: [1999,4,31] every 1 month, 3 times
//   april has 30 days -> [1999,4,30]
//   may 31 -> [1999,5,31]
//   june has 30 -> [1999,6,30]

fn main(input) {
  let start = input["start"];
  let times = input["times"];
  let every = input["every"];
  
  let result = [];
  let year = start[0];
  let month = start[1];
  let day = start[2];
  
  for i in times {
    let max_day = monthDays(year, month);
    let actual_day = day;
    if actual_day > max_day {
      actual_day = max_day;
    }
    
    let dow = dayNumber(year, month, actual_day) % 7;
    let payment_day = actual_day;
    let payment_month = month;
    let payment_year = year;
    
    if dow == 6 || dow == 0 {
      let monday_year = payment_year;
      let monday_month = payment_month;
      let monday_day = payment_day + (1 + 7 - dow) % 7;
      if dow == 0 {
        monday_day = payment_day + 1;
      } else {
        monday_day = payment_day + 2;
      }
      
      let max_monday = monthDays(monday_year, monday_month);
      if monday_day > max_monday {
        payment_day = payment_day - 2;
        if payment_day < 1 {
          payment_month = payment_month - 1;
          if payment_month < 1 {
            payment_month = 12;
            payment_year = payment_year - 1;
          }
          payment_day = monthDays(payment_year, payment_month) + payment_day;
        }
      } else {
        payment_day = monday_day;
        payment_month = monday_month;
        payment_year = monday_year;
      }
    }
    
    push(result, [payment_year, payment_month, payment_day]);
    
    month = month + every;
    while month > 12 {
      month = month - 12;
      year = year + 1;
    }
  }
  
  return result;
}

fn leap(y) {
  return y % 4 == 0 && y % 100 != 0 || y % 400 == 0;
}

fn monthDays(y, m) {
  if m == 2 && leap(y) { return 29; }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

fn dayNumber(y, m, d) {
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 { n = n + monthDays(y, k + 1); }
  return n;
}
```

### template
```
// rules:
//   {name} -> value or "?" if missing
//   {name|other} -> value or other if missing/empty
//   {{ -> {, }} -> }
//   read left to right; inside tag everything to next } belongs
//   unclosed tag or single } outside tag: null
// state: result string; parsing position i
// edges: empty text; nested braces; just }

fn main(input) {
  let text = input["text"];
  let values = input["values"];
  
  let result = "";
  let i = 0;
  
  while i < len(text) {
    if text[i] == "{" {
      if i + 1 < len(text) && text[i + 1] == "{" {
        result = result + "{";
        i = i + 2;
      } else {
        let j = i + 1;
        while j < len(text) && text[j] != "}" {
          j = j + 1;
        }
        if j >= len(text) {
          return null;
        }
        let tag = slice(text, i + 1, j);
        let pipe_pos = find_char(tag, "|");
        let name = "";
        let other = "";
        if pipe_pos == -1 {
          name = tag;
        } else {
          name = slice(tag, 0, pipe_pos);
          other = slice(tag, pipe_pos + 1, len(tag));
        }
        
        let value = values[name];
        if value == null || value == "" {
          if pipe_pos == -1 {
            result = result + "?";
          } else {
            result = result + other;
          }
        } else {
          result = result + value;
        }
        i = j + 1;
      }
    } else if text[i] == "}" {
      if i + 1 < len(text) && text[i + 1] == "}" {
        result = result + "}";
        i = i + 2;
      } else {
        return null;
      }
    } else {
      result = result + text[i];
      i = i + 1;
    }
  }
  
  return result;
}

fn find_char(s, c) {
  for i in len(s) {
    if s[i] == c { return i; }
  }
  return -1;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### sheet
```
// rules:
//   ["num", n]: value is n
//   ["sum", names]: add values of named cells (0 if not in record)
//   ["max", names]: max value of named cells
//   loop: cell depends on itself directly or through others -> "loop"
//   any cell depending on a loop cell -> "loop"
// state: values map; computing set to detect loops
// edges: self-reference; circular reference through multiple cells
// trace: b=sum[a], a=num -2, c=sum[z]
//   a=-2, b=-2, c=0 (z doesn't exist)

fn main(input) {
  let result = {};
  let computing = {};
  
  for name in input {
    let val = compute(name, input, result, computing);
    result[name] = val;
  }
  
  return result;
}

fn compute(name, input, result, computing) {
  if result[name] != null {
    return result[name];
  }
  if computing[name] == true {
    return "loop";
  }
  
  computing[name] = true;
  
  let spec = input[name];
  let val = null;
  
  if spec[0] == "num" {
    val = spec[1];
  } else if spec[0] == "sum" {
    let total = 0;
    for dep_name in spec[1] {
      let dep_val = compute(dep_name, input, result, computing);
      if dep_val == "loop" {
        val = "loop";
        break;
      } else {
        total = total + dep_val;
      }
    }
    if val != "loop" {
      val = total;
    }
  } else if spec[0] == "max" {
    let max_val = null;
    for dep_name in spec[1] {
      let dep_val = compute(dep_name, input, result, computing);
      if dep_val == "loop" {
        val = "loop";
        break;
      } else {
        if max_val == null || dep_val > max_val {
          max_val = dep_val;
        }
      }
    }
    if val != "loop" {
      val = max_val;
    }
  }
  
  computing[name] = false;
  return val;
}
```

### runoff
```
// rules:
//   each ballot gives votes to its first remaining name
//   if name has >50% votes or only one left: wins
//   otherwise lowest votes out; tie: last alphabetically out
// state: standings map name->votes; still_in list of names
// edges: one name; ties in lowest
// trace: [2 ann di bo cy], [1 cy ann bo di]
//   round 1: ann 2, cy 1 -> ann wins

fn main(input) {
  let names = input["names"];
  let ballots = input["ballots"];
  
  let still_in = [];
  for name in names {
    push(still_in, name);
  }
  
  let out_order = [];
  let round = 0;
  
  while len(still_in) > 1 {
    round = round + 1;
    let votes = {};
    let total_votes = 0;
    
    for ballot in ballots {
      let count = ballot[0];
      let choices = ballot[1];
      let voted_for = null;
      for choice in choices {
        if find_in_list(still_in, choice) != -1 {
          voted_for = choice;
          break;
        }
      }
      if voted_for != null {
        if votes[voted_for] == null { votes[voted_for] = 0; }
        votes[voted_for] = votes[voted_for] + count;
        total_votes = total_votes + count;
      }
    }
    
    let winner = null;
    for name in still_in {
      let v = 0;
      if votes[name] != null { v = votes[name]; }
      if v * 2 > total_votes {
        winner = name;
        break;
      }
    }
    
    if winner != null {
      return {"winner": winner, "rounds": round, "out": out_order};
    }
    
    let min_votes = 999999999;
    for name in still_in {
      let v = 0;
      if votes[name] != null { v = votes[name]; }
      if v < min_votes {
        min_votes = v;
      }
    }
    
    let to_remove = "";
    for name in still_in {
      let v = 0;
      if votes[name] != null { v = votes[name]; }
      if v == min_votes {
        if to_remove == "" || name > to_remove {
          to_remove = name;
        }
      }
    }
    
    push(out_order, to_remove);
    let pos = find_in_list(still_in, to_remove);
    remove(still_in, pos);
  }
  
  return {"winner": still_in[0], "rounds": round + 1, "out": out_order};
}

fn find_in_list(lst, v) {
  for i in len(lst) { if lst[i] == v { return i; } }
  return -1;
}
```

### cursor
```
// rules:
//   char: insert at cursor, cursor after it
//   left/right: move cursor, stays in bounds
//   home/end: cursor to start/end
//   back: delete char before cursor
//   del: delete char after cursor
//   word: delete spaces before cursor, then chars back to next space or start
// state: text; cursor position
// edges: at start/end; no chars to delete
// trace: a del home space word d
//   a: "a" cursor 1; del: "a" cursor 1 (no after); home: cursor 0; space: " a" cursor 1
//   word: delete space: " a" -> "a", delete back to start: "" cursor 0; d: "d" cursor 1

fn main(input) {
  let text = "";
  let cursor = 0;
  
  for key in input {
    if len(key) == 1 {
      text = slice_insert(text, cursor, key);
      cursor = cursor + 1;
    } else if key == "left" {
      if cursor > 0 { cursor = cursor - 1; }
    } else if key == "right" {
      if cursor < len(text) { cursor = cursor + 1; }
    } else if key == "home" {
      cursor = 0;
    } else if key == "end" {
      cursor = len(text);
    } else if key == "back" {
      if cursor > 0 {
        text = slice(text, 0, cursor - 1) + slice(text, cursor, len(text));
        cursor = cursor - 1;
      }
    } else if key == "del" {
      if cursor < len(text) {
        text = slice(text, 0, cursor) + slice(text, cursor + 1, len(text));
      }
    } else if key == "word" {
      let pos = cursor;
      while pos > 0 && text[pos - 1] == " " {
        pos = pos - 1;
      }
      while pos > 0 && text[pos - 1] != " " {
        pos = pos - 1;
      }
      text = slice(text, 0, pos) + slice(text, cursor, len(text));
      cursor = pos;
    }
  }
  
  return slice(text, 0, cursor) + "|" + slice(text, cursor, len(text));
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}

fn slice_insert(s, pos, c) {
  return slice(s, 0, pos) + c + slice(s, pos, len(s));
}
```

### tennis
```
// rules:
//   game: 4+ points with 2+ lead
//   set: 6+ games with 2+ lead OR 7-6
//   6-6: tie-break (7 points, 2 lead)
//   points display: 0,15,30,40 or deuce/ad or tie-break numbers
// state: set_games [a,b]; game_points [a,b]; set_over
// edges: exactly 2 lead; deuce; after set won stop counting
// trace: BBB AAB -> game to B 3-0, etc

fn main(input) {
  let set_games = [0, 0];
  let game_points = [0, 0];
  let set_over = false;
  
  for point in input {
    if set_over { break; }
    
    if point == "A" {
      game_points[0] = game_points[0] + 1;
    } else {
      game_points[1] = game_points[1] + 1;
    }
    
    let a = game_points[0];
    let b = game_points[1];
    
    let game_won = false;
    let game_winner = "";
    
    if a >= 4 && a - b >= 2 {
      game_won = true;
      game_winner = "A";
    } else if b >= 4 && b - a >= 2 {
      game_won = true;
      game_winner = "B";
    }
    
    if game_won {
      if game_winner == "A" {
        set_games[0] = set_games[0] + 1;
      } else {
        set_games[1] = set_games[1] + 1;
      }
      game_points = [0, 0];
      
      if set_games[0] >= 6 && set_games[0] - set_games[1] >= 2 {
        set_over = true;
      } else if set_games[1] >= 6 && set_games[1] - set_games[0] >= 2 {
        set_over = true;
      } else if set_games[0] == 7 && set_games[1] == 6 {
        set_over = true;
      } else if set_games[0] == 6 && set_games[1] == 7 {
        set_over = true;
      }
    }
  }
  
  let points_str = "";
  if set_over {
    points_str = "";
  } else if set_games[0] == 6 && set_games[1] == 6 {
    points_str = str(game_points[0]) + "-" + str(game_points[1]);
  } else {
    let display = ["0", "15", "30", "40"];
    let a = game_points[0];
    let b = game_points[1];
    if a < 4 && b < 4 {
      points_str = display[a] + "-" + display[b];
    } else if a >= 3 && b >= 3 {
      if a == b {
        points_str = "deuce";
      } else if a > b {
        points_str = "ad A";
      } else {
        points_str = "ad B";
      }
    } else {
      if a < 4 {
        points_str = display[a] + "-" + display[b];
      } else {
        points_str = display[a] + "-" + display[b];
      }
    }
  }
  
  let winner = null;
  if set_over {
    if set_games[0] > set_games[1] {
      winner = "A";
    } else {
      winner = "B";
    }
  }
  
  return {"games": set_games, "points": points_str, "winner": winner};
}
```

### dice
```
// rules:
//   3+ same: 100*num (1000 for 1); doubled 4th, again 5th, again 6th
//   other: 100 per 1, 50 per 5
//   all 1-6: 1500
//   0 score: lose half total (rounded down)
//   game ends when total >= 2000
// state: total; scores list
// edges: exactly 1500; losing half
// trace: [5,5,6] 100, [2,3,2,3] 0, [5,5,5,1,1] 700 total 750

fn main(input) {
  let total = 0;
  let scores = [];
  
  for throw in input {
    if total >= 2000 { break; }
    
    let counts = {};
    for die in throw {
      if counts[die] == null { counts[die] = 0; }
      counts[die] = counts[die] + 1;
    }
    
    let all_different = true;
    let has_1_to_6 = true;
    for i in 6 {
      if counts[i + 1] != 1 {
        has_1_to_6 = false;
      }
    }
    
    let score = 0;
    if has_1_to_6 && len(throw) == 6 {
      score = 1500;
    } else {
      for die in counts {
        let count = counts[die];
        if count >= 3 {
          if die == 1 {
            score = score + 1000;
          } else {
            score = score + 100 * die;
          }
          if count >= 4 { score = score + 1000; }
          if count >= 5 { score = score + 1000; }
          if count >= 6 { score = score + 1000; }
        } else {
          if die == 1 {
            score = score + count * 100;
          } else if die == 5 {
            score = score + count * 50;
          }
        }
      }
    }
    
    push(scores, score);
    
    if score == 0 {
      total = total / 2;
    } else {
      total = total + score;
    }
  }
  
  return {"scores": scores, "total": total};
}
```

### lift
```
// rules:
//   fetch nearest person: same floor lowest number, lower floor if equal
//   fetch -> pickup (2s) -> goto to (1s/floor) -> dropoff (2s)
//   report: order served, dropoff time for each, floors moved empty
// state: at floor; people pending; in lift; total time; empty moves
// edges: pick equals drop; ties
// trace: at 2, [6->8, 4->7, 1->3]
//   goto 1 (1 step, 1s), pickup 2 (2s, 3s), goto 3 (2 steps, 5s), dropoff (2s, 7s)
//   goto 4 (1 step, 8s), pickup 1 (2s, 10s), goto 7 (3 steps, 13s), dropoff (2s, 15s)

fn main(input) {
  let at = input["at"];
  let stops = input["stops"];
  
  let pending = [];
  for i in len(stops) {
    push(pending, i);
  }
  
  let order = [];
  let times = [0, 0, 0, 0, 0, 0];
  let empty_moves = 0;
  let time = 0;
  let in_lift = null;
  let lift_to = null;
  
  while len(pending) > 0 || in_lift != null {
    if in_lift != null {
      let to = stops[in_lift][1];
      let moves = abs_diff(at, to);
      empty_moves = empty_moves + 0;
      time = time + moves;
      at = to;
      time = time + 2;
      push(order, in_lift);
      push(times, time);
      in_lift = null;
      
      let found_at = -1;
      for i in len(times) {
        if i == in_lift {
          found_at = i;
        }
      }
    } else {
      let nearest = -1;
      let nearest_dist = 999999;
      
      for i in pending {
        let person = i;
        let from = stops[person][0];
        let dist = abs_diff(at, from);
        
        if dist < nearest_dist {
          nearest = person;
          nearest_dist = dist;
        } else if dist == nearest_dist {
          if from < stops[nearest][0] {
            nearest = person;
          } else if from == stops[nearest][0] && person < nearest {
            nearest = person;
          }
        }
      }
      
      if nearest != -1 {
        let from = stops[nearest][0];
        let moves = abs_diff(at, from);
        
        if in_lift == null {
          empty_moves = empty_moves + moves;
        }
        
        time = time + moves;
        at = from;
        time = time + 2;
        in_lift = nearest;
        
        let pos = find_in_pending(pending, nearest);
        remove(pending, pos);
      }
    }
  }
  
  for i in len(times) {
    times[i] = 0;
  }
  
  time = 0;
  let pending2 = [];
  for i in len(stops) {
    push(pending2, i);
  }
  in_lift = null;
  
  while len(pending2) > 0 || in_lift != null {
    if in_lift != null {
      let to = stops[in_lift][1];
      let moves = abs_diff(at, to);
      time = time + moves;
      at = to;
      time = time + 2;
      times[in_lift] = time;
      push(order, in_lift);
      in_lift = null;
    } else {
      let nearest = -1;
      let nearest_dist = 999999;
      
      for i in pending2 {
        let person = i;
        let from = stops[person][0];
        let dist = abs_diff(at, from);
        
        if dist < nearest_dist {
          nearest = person;
          nearest_dist = dist;
        } else if dist == nearest_dist {
          if from < stops[nearest][0] {
            nearest = person;
          } else if from == stops[nearest][0] && person < nearest {
            nearest = person;
          }
        }
      }
      
      if nearest != -1 {
        let from = stops[nearest][0];
        let moves = abs_diff(at, from);
        time = time + moves;
        at = from;
        time = time + 2;
        in_lift = nearest;
        
        let pos2 = find_in_pending(pending2, nearest);
        remove(pending2, pos2);
      }
    }
  }
  
  let empty_moves2 = 0;
  at = input["at"];
  time = 0;
  pending2 = [];
  for i in len(stops) {
    push(pending2, i);
  }
  in_lift = null;
  
  while len(pending2) > 0 || in_lift != null {
    if in_lift != null {
      let to = stops[in_lift][1];
      let moves = abs_diff(at, to);
      time = time + moves;
      at = to;
      time = time + 2;
      in_lift = null;
    } else {
      let nearest = -1;
      let nearest_dist = 999999;
      
      for i in pending2 {
        let person = i;
        let from = stops[person][0];
        let dist = abs_diff(at, from);
        
        if dist < nearest_dist {
          nearest = person;
          nearest_dist = dist;
        } else if dist == nearest_dist {
          if from < stops[nearest][0] {
            nearest = person;
          } else if from == stops[nearest][0] && person < nearest {
            nearest = person;
          }
        }
      }
      
      if nearest != -1 {
        let from = stops[nearest][0];
        let moves = abs_diff(at, from);
        empty_moves2 = empty_moves2 + moves;
        time = time + moves;
        at = from;
        time = time + 2;
        in_lift = nearest;
        
        let pos3 = find_in_pending(pending2, nearest);
        remove(pending2, pos3);
      }
    }
  }
  
  return {"order": order, "times": times, "empty": empty_moves2};
}

fn abs_diff(a, b) {
  if a > b { return a - b; }
  return b - a;
}

fn find_in_pending(lst, v) {
  for i in len(lst) { if lst[i] == v { return i; } }
  return -1;
}
```

### versions
```
// rules:
//   compare number by number; missing = 0
//   equal numbers: tagged < untagged; tags alphabetically
//   best: highest without tag >= min
// state: sorted list; best version
// edges: single number; tags; exact min match
// trace: [0, 1.2.10, 1.0, 0.10-rc, 2, 1] min 0
//   sorts to [0, 0.10-rc, 1, 1.0, 1.2.10, 2]
//   best is 2

fn main(input) {
  let have = input["have"];
  let min_v = input["min"];
  
  let parsed = [];
  for v in have {
    push(parsed, parse_version(v));
  }
  
  let sorted_with_orig = [];
  for i in len(have) {
    push(sorted_with_orig, [parsed[i], have[i], i]);
  }
  
  sorted_with_orig = sort_versions(sorted_with_orig);
  
  let sorted = [];
  for item in sorted_with_orig {
    push(sorted, item[1]);
  }
  
  let best = null;
  let min_parsed = parse_version(min_v);
  
  for item in sorted_with_orig {
    let v_parsed = item[0];
    let v_str = item[1];
    if v_parsed[1] == null && compare_versions(v_parsed, min_parsed) >= 0 {
      best = v_str;
      break;
    }
  }
  
  return {"sorted": sorted, "best": best};
}

fn parse_version(s) {
  let dash_pos = -1;
  for i in len(s) {
    if s[i] == "-" {
      dash_pos = i;
      break;
    }
  }
  
  let num_part = s;
  let tag = null;
  if dash_pos != -1 {
    num_part = slice_str(s, 0, dash_pos);
    tag = slice_str(s, dash_pos + 1, len(s));
  }
  
  let nums = split_version(num_part);
  
  while len(nums) < 4 {
    push(nums, 0);
  }
  
  return [nums[0], tag, nums[1], nums[2], nums[3]];
}

fn split_version(s) {
  let parts = [];
  let cur = "";
  for c in s {
    if c == "." {
      if cur != "" {
        push(parts, int(cur));
      }
      cur = "";
    } else {
      cur = cur + c;
    }
  }
  if cur != "" {
    push(parts, int(cur));
  }
  return parts;
}

fn compare_versions(a, b) {
  for i in 4 {
    let a_num = a[i];
    let b_num = b[i];
    if a_num < b_num { return -1; }
    if a_num > b_num { return 1; }
  }
  
  let a_tag = a[1];
  let b_tag = b[1];
  
  if a_tag == null && b_tag == null { return 0; }
  if a_tag != null && b_tag == null { return -1; }
  if a_tag == null && b_tag != null { return 1; }
  
  if a_tag < b_tag { return -1; }
  if a_tag > b_tag { return 1; }
  
  return 0;
}

fn sort_versions(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && compare_versions(out[i][0], out[i - 1][0]) < 0 {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn slice_str(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### stack
```
// rules:
//   box [col, wide, high] covers col to col+wide-1
//   lands on highest under any column
//   sticks out right: skipped
//   lands badly (not flat): taken away, plus last one
// state: heights array for each column
// edges: exact width; bad landing
// trace: width 4, [[2,1,3]] -> heights[2]=3, rest 0

fn main(input) {
  let width = input["width"];
  let boxes = input["boxes"];
  
  let heights = [];
  for i in width {
    push(heights, 0);
  }
  
  let skipped = 0;
  let bad = 0;
  
  for box in boxes {
    let col = box[0];
    let wide = box[1];
    let high = box[2];
    
    if col + wide > width {
      skipped = skipped + 1;
      continue;
    }
    
    let base_height = 0;
    let flat = true;
    for c in wide {
      let c_idx = col + c;
      if heights[c_idx] > base_height {
        base_height = heights[c_idx];
      }
    }
    
    for c in wide {
      let c_idx = col + c;
      if heights[c_idx] != base_height {
        flat = false;
      }
    }
    
    if flat {
      for c in wide {
        let c_idx = col + c;
        heights[c_idx] = base_height + high;
      }
    } else {
      bad = bad + 1;
      if len(heights) > 0 {
        for c in wide {
          let c_idx = col + c;
          if heights[c_idx] >= high {
            heights[c_idx] = heights[c_idx] - high;
          }
        }
      }
    }
  }
  
  return {"heights": heights, "skipped": skipped, "bad": bad};
}
```

### tax
```
// rules:
//   income split by bands, each part taxed at band rate, rounded down
//   negative income: loss kept, applied to next incomes
//   loss applied before tax calculation
// state: loss_carried = 0; taxes list
// edges: exact band boundary; loss > next income
// trace: bands [[99,3],[333,11],[null,45]]
//   income 1203: 99*3% + (333-99)*11% + (1203-333)*45%

fn main(input) {
  let bands = input["bands"];
  let incomes = input["incomes"];
  
  let taxes = [];
  let loss_carried = 0;
  
  for income in incomes {
    let net_income = income - loss_carried;
    if net_income < 0 {
      loss_carried = loss_carried - income;
      push(taxes, 0);
    } else {
      loss_carried = 0;
      let tax = 0;
      let prev_limit = 0;
      
      for band in bands {
        let limit = band[0];
        let rate = band[1];
        
        let taxable = net_income - prev_limit;
        if limit != null && taxable > limit - prev_limit {
          taxable = limit - prev_limit;
        }
        
        if taxable > 0 {
          tax = tax + taxable * rate / 100;
        }
        
        if limit != null {
          prev_limit = limit;
        } else {
          break;
        }
        
        if net_income < limit {
          break;
        }
      }
      
      push(taxes, tax);
    }
  }
  
  return {"taxes": taxes, "loss": loss_carried};
}
```

### regions
```
// rules:
//   same letter, side-adjacent: form region
//   region size >= 2 counted
//   touches: different letters adjacent to region
//   order: by size desc, then letter, then first cell reading order
// state: visited map; regions list
// edges: single cells; . doesn't count
// trace: ["aa","ba","ab","ba"]
//   a region: (0,0) (0,1) (1,1) (2,0) = 4... actually 3 cells touching

fn main(input) {
  let rows = input;
  let visited = {};
  let regions = [];
  
  for r in len(rows) {
    for c in len(rows[r]) {
      let cell = rows[r][c];
      if cell == "." { continue; }
      
      let key = str(r) + "," + str(c);
      if visited[key] == true { continue; }
      
      let region_cells = [];
      let queue = [[r, c]];
      visited[key] = true;
      
      while len(queue) > 0 {
        let pos = queue[0];
        remove(queue, 0);
        let cr = pos[0];
        let cc = pos[1];
        push(region_cells, [cr, cc]);
        
        let directions = [[cr-1,cc],[cr+1,cc],[cr,cc-1],[cr,cc+1]];
        for dir in directions {
          let nr = dir[0];
          let nc = dir[1];
          if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) {
            let nkey = str(nr) + "," + str(nc);
            if visited[nkey] != true && rows[nr][nc] == cell {
              visited[nkey] = true;
              push(queue, [nr, nc]);
            }
          }
        }
      }
      
      if len(region_cells) >= 2 {
        let touches = {};
        for cell_pos in region_cells {
          let cr = cell_pos[0];
          let cc = cell_pos[1];
          let directions = [[cr-1,cc],[cr+1,cc],[cr,cc-1],[cr,cc+1]];
          for dir in directions {
            let nr = dir[0];
            let nc = dir[1];
            if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) {
              let other = rows[nr][nc];
              if other != "." && other != cell {
                touches[other] = true;
              }
            }
          }
        }
        
        let first_cell = region_cells[0];
        for c in region_cells {
          if c[0] < first_cell[0] || c[0] == first_cell[0] && c[1] < first_cell[1] {
            first_cell = c;
          }
        }
        
        push(regions, [cell, len(region_cells), len(touches), first_cell]);
      }
    }
  }
  
  regions = sort_regions(regions);
  
  let result = [];
  for r in regions {
    push(result, [r[0], r[1], r[2]]);
  }
  
  return result;
}

fn sort_regions(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before_region(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before_region(a, b) {
  if a[1] != b[1] { return a[1] > b[1]; }
  if a[0] != b[0] { return a[0] < b[0]; }
  let ar = a[3][0];
  let ac = a[3][1];
  let br = b[3][0];
  let bc = b[3][1];
  if ar != br { return ar < br; }
  return ac < bc;
}
```

### words
```
// rules:
//   -9999 to 9999
//   0-19 words, tens, joined with -, hundreds " and ", thousands ", "
// state: working with absolute value, negate at end
// edges: 0, negatives, teens
// trace: 630 = 6*100 + 30 = "six hundred and thirty"
//   5096 = 5*1000 + 96 = "five thousand and ninety-six"

fn main(n) {
  if n == 0 { return "zero"; }
  
  let neg = false;
  if n < 0 {
    neg = true;
    n = 0 - n;
  }
  
  let result = "";
  let thousands = n / 1000;
  let remainder = n % 1000;
  
  if thousands > 0 {
    result = number_words(thousands) + " thousand";
    if remainder > 0 {
      result = result + ", " + number_words(remainder);
    }
  } else {
    result = number_words(remainder);
  }
  
  if neg {
    result = "minus " + result;
  }
  
  return result;
}

fn number_words(n) {
  if n == 0 { return ""; }
  
  let hundreds = n / 100;
  let remainder = n % 100;
  
  let result = "";
  if hundreds > 0 {
    result = units_words(hundreds) + " hundred";
    if remainder > 0 {
      result = result + " and " + two_digit_words(remainder);
    }
  } else {
    result = two_digit_words(remainder);
  }
  
  return result;
}

fn two_digit_words(n) {
  if n < 10 {
    return units_words(n);
  } else if n < 20 {
    return teens_words(n);
  } else {
    let tens = n / 10;
    let units = n % 10;
    let result = tens_words(tens);
    if units > 0 {
      result = result + "-" + units_words(units);
    }
    return result;
  }
}

fn units_words(n) {
  let words = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  if n >= 0 && n < 10 {
    return words[n];
  }
  return "";
}

fn teens_words(n) {
  let words = ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  if n >= 10 && n < 20 {
    return words[n - 10];
  }
  return "";
}

fn tens_words(n) {
  let words = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  if n >= 2 && n < 10 {
    return words[n];
  }
  return "";
}
```

### install
```
// rules:
//   install recursively: each package needs first, in order
//   skip if already installed
//   fail if unknown package or circular dependency
// state: installed list; failed list
// edges: circular refs; missing packages
// trace: needs {b:[a,e,d], ...}, ask [c, b]
//   c: install c OK; b: need a, then e, then d, then b OK

fn main(input) {
  let needs = input["needs"];
  let ask = input["ask"];
  
  let installed = [];
  let failed = [];
  let computing = {};
  
  for package in ask {
    if find_in_list(installed, package) == -1 {
      let can_install = install_package(package, needs, installed, computing);
      if can_install == false {
        push(failed, package);
      }
    }
  }
  
  return {"installed": installed, "failed": failed};
}

fn install_package(pkg, needs, installed, computing) {
  if find_in_list(installed, pkg) != -1 {
    return true;
  }
  
  if computing[pkg] == true {
    return false;
  }
  
  if needs[pkg] == null {
    return false;
  }
  
  computing[pkg] = true;
  
  let pkg_needs = needs[pkg];
  for dep in pkg_needs {
    if install_package(dep, needs, installed, computing) == false {
      return false;
    }
  }
  
  computing[pkg] = false;
  push(installed, pkg);
  return true;
}

fn find_in_list(lst, v) {
  for i in len(lst) { if lst[i] == v { return i; } }
  return -1;
}
```

### poker
```
// rules:
//   ranks: 2-9, T, J, Q, K, A
//   suits: C, D, H, S
//   hands: straight flush, four, full, flush, straight, three, two pair, pair, high
// state: classify each hand
// edges: ace high or low in straight; ties

fn main(input) {
  let kinds = [];
  let best_idx = null;
  let best_rank = 10;
  
  for hand in input {
    let kind = classify_hand(hand);
    push(kinds, kind);
    
    let rank = rank_hand(kind);
    if best_idx == null || rank < best_rank {
      best_idx = find_hand_index(input, hand);
      best_rank = rank;
    }
  }
  
  return {"kinds": kinds, "best": best_idx};
}

fn classify_hand(hand) {
  let ranks = [];
  let suits = [];
  for card in hand {
    push(ranks, card[0]);
    push(suits, card[1]);
  }
  
  let is_flush = check_flush(suits);
  let is_straight = check_straight(ranks);
  
  let rank_counts = {};
  for r in ranks {
    if rank_counts[r] == null { rank_counts[r] = 0; }
    rank_counts[r] = rank_counts[r] + 1;
  }
  
  let counts = [];
  for r in rank_counts {
    push(counts, rank_counts[r]);
  }
  
  if is_straight && is_flush { return "straight flush"; }
  if has_count(counts, 4) { return "four"; }
  if has_count(counts, 3) && has_count(counts, 2) { return "full house"; }
  if is_flush { return "flush"; }
  if is_straight { return "straight"; }
  if has_count(counts, 3) { return "three"; }
  if has_count_pair(counts, 2) >= 2 { return "two pair"; }
  if has_count(counts, 2) { return "pair"; }
  return "high";
}

fn check_flush(suits) {
  for i in len(suits) {
    if suits[i] != suits[0] { return false; }
  }
  return true;
}

fn check_straight(ranks) {
  let rank_values = [];
  for r in ranks {
    push(rank_values, rank_to_value(r));
  }
  
  rank_values = sort_numbers(rank_values);
  
  let is_consecutive = true;
  for i in 4 {
    if rank_values[i + 1] != rank_values[i] + 1 {
      is_consecutive = false;
      break;
    }
  }
  
  if is_consecutive { return true; }
  
  if rank_values[0] == 2 && rank_values[4] == 14 {
    return true;
  }
  
  return false;
}

fn rank_to_value(r) {
  if r == "A" { return 14; }
  if r == "K" { return 13; }
  if r == "Q" { return 12; }
  if r == "J" { return 11; }
  if r == "T" { return 10; }
  return int(r);
}

fn has_count(counts, c) {
  for cnt in counts {
    if cnt == c { return true; }
  }
  return false;
}

fn has_count_pair(counts, c) {
  let found = 0;
  for cnt in counts {
    if cnt == c { found = found + 1; }
  }
  return found;
}

fn rank_hand(kind) {
  if kind == "straight flush" { return 1; }
  if kind == "four" { return 2; }
  if kind == "full house" { return 3; }
  if kind == "flush" { return 4; }
  if kind == "straight" { return 5; }
  if kind == "three" { return 6; }
  if kind == "two pair" { return 7; }
  if kind == "pair" { return 8; }
  return 9;
}

fn find_hand_index(hands, target) {
  for i in len(hands) {
    if hands[i] == target { return i; }
  }
  return -1;
}

fn sort_numbers(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i] < out[i - 1] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}
```

### csv
```
// rules:
//   lines separated by \n; fields by comma
//   quoted field starts with " and ends with "; can hold commas/newlines
//   "" inside quotes = one "
//   unquoted fields stripped of spaces? no, taken as-is
//   empty lines skipped
//   all lines must have same field count
// state: parsing position; current line; field list
// edges: unclosed quote; trailing chars after quote

fn main(input) {
  let lines_raw = split_by_newline(input);
  let lines = [];
  
  for line in lines_raw {
    if line != "" {
      push(lines, line);
    }
  }
  
  if len(lines) == 0 { return []; }
  
  let first_line_fields = parse_line(lines[0]);
  if first_line_fields == null { return null; }
  
  let result = [first_line_fields];
  let expected_count = len(first_line_fields);
  
  for i in len(lines) - 1 {
    let idx = i + 1;
    let fields = parse_line(lines[idx]);
    if fields == null { return null; }
    if len(fields) != expected_count { return null; }
    push(result, fields);
  }
  
  return result;
}

fn split_by_newline(s) {
  let result = [];
  let current = "";
  for c in s {
    if c == "\n" {
      push(result, current);
      current = "";
    } else {
      current = current + c;
    }
  }
  push(result, current);
  return result;
}

fn parse_line(line) {
  let fields = [];
  let i = 0;
  
  while i < len(line) {
    let field = "";
    
    if line[i] == "\"" {
      i = i + 1;
      while i < len(line) {
        if line[i] == "\"" {
          if i + 1 < len(line) && line[i + 1] == "\"" {
            field = field + "\"";
            i = i + 2;
          } else {
            i = i + 1;
            break;
          }
        } else {
          field = field + line[i];
          i = i + 1;
        }
      }
      
      if i > len(line) {
        return null;
      }
      
      if i < len(line) && line[i] != "," && line[i] != "\n" {
        return null;
      }
    } else {
      while i < len(line) && line[i] != "," {
        field = field + line[i];
        i = i + 1;
      }
    }
    
    push(fields, field);
    
    if i < len(line) && line[i] == "," {
      i = i + 1;
    }
  }
  
  return fields;
}
```

### packer
```
// rules:
//   try piece lengths 1, 2, 3; take one with most repeat coverage
//   minimum 4 letters coverage to pack; shorter piece when equal
//   otherwise output one letter, move to next
// state: packed result; position i
// trace: "cacabbbb"
//   ca repeats 2x (4 letters) -> (ca2); b repeats 4x (4 letters) -> (b4); result "(ca2)(b4)"

fn main(input) {
  let result = "";
  let i = 0;
  
  while i < len(input) {
    let best_piece = "";
    let best_count = 1;
    let best_len = 1;
    let best_coverage = 0;
    
    for plen in 3 {
      let len = plen + 1;
      if i + len > len(input) { continue; }
      
      let piece = slice_str(input, i, i + len);
      let count = 1;
      let pos = i + len;
      
      while pos + len <= len(input) && slice_str(input, pos, pos + len) == piece {
        count = count + 1;
        pos = pos + len;
      }
      
      let coverage = count * len;
      
      if coverage >= 4 {
        if coverage > best_coverage || coverage == best_coverage && len < best_len {
          best_piece = piece;
          best_count = count;
          best_len = len;
          best_coverage = coverage;
        }
      }
    }
    
    if best_coverage >= 4 {
      result = result + "(" + best_piece + str(best_count) + ")";
      i = i + best_coverage;
    } else {
      result = result + input[i];
      i = i + 1;
    }
  }
  
  let saved = len(input) - len(result);
  return {"packed": result, "saved": saved};
}

fn slice_str(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### recipe
```
// rules:
//   take from store first
//   run rule minimum times to cover rest
//   get needs in alphabetical order
//   made beyond need goes to store
// state: store amounts; runs map; missing map
// trace: want [ash, 2], cog 6 in store, ash needs 3 cog per run
//   need 2, have 0, run ash 1x -> need 3 cog, have 6 -> make with 3

fn main(input) {
  let store = input["store"];
  let rules = input["rules"];
  let want = input["want"];
  
  let runs = {};
  let missing = {};
  
  let needed = make_map();
  needed[want[0]] = want[1];
  
  while has_pending(needed) {
    let thing = get_first_pending(needed);
    let need_count = needed[thing];
    
    let have = 0;
    if store[thing] != null {
      have = store[thing];
    }
    
    let taken = have;
    if taken > need_count {
      taken = need_count;
    }
    
    store[thing] = have - taken;
    let still_need = need_count - taken;
    
    if still_need > 0 {
      if rules[thing] == null {
        if missing[thing] == null { missing[thing] = 0; }
        missing[thing] = missing[thing] + still_need;
      } else {
        let rule = rules[thing];
        let makes = rule["makes"];
        let from = rule["from"];
        
        let run_times = (still_need + makes - 1) / makes;
        if runs[thing] == null { runs[thing] = 0; }
        runs[thing] = runs[thing] + run_times;
        
        for input_thing in from {
          let amount = from[input_thing];
          let total_need = amount * run_times;
          if needed[input_thing] == null {
            needed[input_thing] = total_need;
          } else {
            needed[input_thing] = needed[input_thing] + total_need;
          }
        }
        
        let made = run_times * makes;
        store[thing] = made - still_need;
      }
    }
    
    needed[thing] = null;
  }
  
  return {"runs": runs, "missing": missing};
}

fn make_map() { return {}; }

fn has_pending(m) {
  for k in m {
    if m[k] != null {
      return true;
    }
  }
  return false;
}

fn get_first_pending(m) {
  let items = [];
  for k in m {
    if m[k] != null {
      push(items, k);
    }
  }
  items = sort_strings(items);
  return items[0];
}

fn sort_strings(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i] < out[i - 1] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}
```

### shifts
```
// rules:
//   shift [start, end]; if end <= start: next day
//   night: 22:00 to 06:00 (pays 2x)
//   >6 hours: first 30 min unpaid
//   >8 paid hours: pay 2x for minutes after 480
// state: total paid minutes; total pay
// trace: [22:45, 17:00] = 18h 15min, includes break

fn main(input) {
  let shifts = input;
  let pays = [];
  let total_minutes = 0;
  
  for shift in shifts {
    let start = shift[0];
    let end = shift[1];
    
    let start_min = time_to_minutes(start);
    let end_min = time_to_minutes(end);
    
    if end_min <= start_min {
      end_min = end_min + 24 * 60;
    }
    
    let total_shift_minutes = end_min - start_min;
    let unpaid_break = 0;
    
    if total_shift_minutes > 6 * 60 {
      unpaid_break = 30;
    }
    
    let paid_minutes = total_shift_minutes - unpaid_break;
    let pay = 0;
    
    let night_pay = 0;
    let day_pay = 0;
    
    let current = start_min;
    let remaining = paid_minutes;
    
    if total_shift_minutes > 6 * 60 {
      current = current + 30;
    }
    
    while remaining > 0 && current < end_min {
      let night_start = 22 * 60;
      let night_end = 6 * 60;
      
      let is_night = false;
      if current >= night_start || current < night_end {
        is_night = true;
      }
      
      if is_night {
        night_pay = night_pay + 1;
      } else {
        day_pay = day_pay + 1;
      }
      
      current = current + 1;
      remaining = remaining - 1;
    }
    
    pay = day_pay + night_pay * 2;
    
    if paid_minutes > 8 * 60 {
      let overtime_minutes = paid_minutes - 8 * 60;
      pay = pay + overtime_minutes;
    }
    
    push(pays, pay);
    total_minutes = total_minutes + paid_minutes;
  }
  
  let hours = total_minutes / 60;
  let mins = total_minutes % 60;
  let total_str = str(hours) + ":" + pad(mins, 2);
  
  return {"pay": pays, "total": total_str};
}

fn time_to_minutes(t) {
  let parts = split_time(t);
  let h = int(parts[0]);
  let m = int(parts[1]);
  return h * 60 + m;
}

fn split_time(t) {
  let result = [];
  let cur = "";
  for c in t {
    if c == ":" {
      push(result, cur);
      cur = "";
    } else {
      cur = cur + c;
    }
  }
  push(result, cur);
  return result;
}

fn pad(n, w) {
  let s = str(n);
  while len(s) < w {
    s = "0" + s;
  }
  return s;
}
```