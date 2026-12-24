### vending
```
fn main(input) {
  let stock = input["stock"];
  let events = input["events"];
  let credit = 0;
  let sold = [];
  let refused = 0;
  
  for event in events {
    let kind = event[0];
    if kind == "coin" {
      let v = event[1];
      if v == 1 || v == 2 || v == 5 || v == 10 {
        credit = credit + v;
      } else {
        refused = refused + 1;
      }
    } else if kind == "pick" {
      let item = event[1];
      if stock[item] == null || stock[item][0] == 0 || stock[item][1] > credit {
        refused = refused + 1;
      } else {
        stock[item][0] = stock[item][0] - 1;
        credit = credit - stock[item][1];
        push(sold, item);
      }
    } else if kind == "back" {
      credit = 0;
    }
  }
  
  return {"sold": sold, "refused": refused, "paid": 0, "credit": credit};
}
```

### library
```
fn main(input) {
  let out_books = {};
  let reader_books = {};
  let borrow_dates = {};
  let refused = [];
  let fines = {};
  
  for idx in len(input) {
    let record = input[idx];
    let day = record[0];
    let kind = record[1];
    let who = record[2];
    let title = record[3];
    
    if kind == "borrow" {
      let can_borrow = true;
      if out_books[title] != null {
        can_borrow = false;
      }
      if reader_books[who] == null {
        reader_books[who] = [];
      }
      if len(reader_books[who]) >= 2 {
        can_borrow = false;
      }
      for book in reader_books[who] {
        let borrow_day = borrow_dates[who][book];
        if day - borrow_day > 14 {
          can_borrow = false;
        }
      }
      if can_borrow {
        push(reader_books[who], title);
        out_books[title] = who;
        if borrow_dates[who] == null {
          borrow_dates[who] = {};
        }
        borrow_dates[who][title] = day;
      } else {
        push(refused, idx);
      }
    } else if kind == "return" {
      if reader_books[who] == null || find(reader_books[who], title) == -1 {
        push(refused, idx);
      } else {
        let borrow_day = borrow_dates[who][title];
        let overdue = day - borrow_day - 14;
        if overdue > 0 {
          let fine = overdue;
          if fine > 10 {
            fine = 10;
          }
          if fines[who] == null {
            fines[who] = 0;
          }
          fines[who] = fines[who] + fine;
        }
        let idx_book = find(reader_books[who], title);
        remove(reader_books[who], idx_book);
        remove(out_books, title);
      }
    }
  }
  
  let fines_list = [];
  for who in fines {
    push(fines_list, [who, fines[who]]);
  }
  
  let sorted_fines = sort_fines(fines_list);
  let out_titles = sort_titles(keys(out_books));
  
  return {"refused": refused, "fines": sorted_fines, "out": out_titles};
}

fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}

fn sort_fines(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i][0] < out[i - 1][0] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn sort_titles(xs) {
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

### limiter
```
fn main(input) {
  let limit = input["limit"];
  let window = input["window"];
  let calls = input["calls"];
  let let_through = [];
  let count = {};
  let refused_count = {};
  
  for call in calls {
    let second = call[0];
    let user = call[1];
    
    if count[user] == null {
      count[user] = [];
    }
    if refused_count[user] == null {
      refused_count[user] = 0;
    }
    
    let recent = 0;
    for i in len(count[user]) {
      if second - count[user][i] < window {
        recent = recent + 1;
      }
    }
    
    if recent < limit {
      push(count[user], second);
      push(let_through, true);
    } else {
      refused_count[user] = refused_count[user] + 1;
      push(let_through, false);
    }
  }
  
  let worst = null;
  let max_refused = 0;
  for user in refused_count {
    if refused_count[user] > max_refused {
      max_refused = refused_count[user];
      worst = user;
    } else if refused_count[user] == max_refused && (worst == null || user < worst) {
      worst = user;
    }
  }
  
  if max_refused == 0 {
    worst = null;
  }
  
  return {"let": let_through, "worst": worst};
}
```

### robot
```
fn main(input) {
  let rows = input["rows"];
  let program = input["program"];
  
  let row = 0;
  let col = 0;
  let facing = 0;
  
  for r in len(rows) {
    for c in len(rows[r]) {
      if rows[r][c] == "S" {
        row = r;
        col = c;
      }
    }
  }
  
  let bumps = 0;
  let seen = {};
  seen[str(row) + "," + str(col)] = true;
  
  let i = 0;
  while i < len(program) {
    let c = program[i];
    if c == "F" {
      let nr = row;
      let nc = col;
      if facing == 0 {
        nr = row - 1;
      } else if facing == 1 {
        nc = col + 1;
      } else if facing == 2 {
        nr = row + 1;
      } else if facing == 3 {
        nc = col - 1;
      }
      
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
      if facing < 0 {
        facing = 3;
      }
      i = i + 1;
    } else if c == "R" {
      facing = facing + 1;
      if facing > 3 {
        facing = 0;
      }
      i = i + 1;
    } else if c >= "0" && c <= "9" {
      let num_str = "";
      while i < len(program) && program[i] >= "0" && program[i] <= "9" {
        num_str = num_str + program[i];
        i = i + 1;
      }
      let count = int(num_str);
      if i < len(program) {
        let cmd = program[i];
        for j in count {
          if cmd == "F" {
            let nr = row;
            let nc = col;
            if facing == 0 {
              nr = row - 1;
            } else if facing == 1 {
              nc = col + 1;
            } else if facing == 2 {
              nr = row + 1;
            } else if facing == 3 {
              nc = col - 1;
            }
            if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) && rows[nr][nc] != "#" {
              row = nr;
              col = nc;
              seen[str(row) + "," + str(col)] = true;
            } else {
              bumps = bumps + 1;
            }
          } else if cmd == "L" {
            facing = facing - 1;
            if facing < 0 {
              facing = 3;
            }
          } else if cmd == "R" {
            facing = facing + 1;
            if facing > 3 {
              facing = 0;
            }
          }
        }
        i = i + 1;
      }
    } else {
      i = i + 1;
    }
  }
  
  let facing_str = "up";
  if facing == 1 {
    facing_str = "right";
  } else if facing == 2 {
    facing_str = "down";
  } else if facing == 3 {
    facing_str = "left";
  }
  
  return {"at": [row, col], "facing": facing_str, "bumps": bumps, "seen": len(seen)};
}
```

### rooms
```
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
      let p = plan[i];
      if overlap(start, end, p[1], p[2]) {
        push(overlaps, i);
      }
    }
    
    if len(overlaps) == 0 {
      push(plan, [name, start, end, rank]);
    } else {
      let can_add = true;
      for idx in overlaps {
        if plan[idx][3] >= rank {
          can_add = false;
        }
      }
      if can_add {
        for i in len(overlaps) - 1 - 0 {
          let idx = overlaps[len(overlaps) - 1 - i];
          push(thrown, plan[idx][0]);
          remove(plan, idx);
        }
        push(plan, [name, start, end, rank]);
      } else {
        push(rejected, name);
      }
    }
  }
  
  sort_plan(plan);
  return {"plan": plan, "rejected": rejected, "thrown": thrown};
}

fn overlap(a, b, c, d) {
  return a < d && c < b;
}

fn sort_plan(xs) {
  let i = 1;
  while i < len(xs) {
    let j = i;
    while j > 0 && xs[j][1] < xs[j - 1][1] {
      let t = xs[j];
      xs[j] = xs[j - 1];
      xs[j - 1] = t;
      j = j - 1;
    }
    i = i + 1;
  }
}
```

### monthly
```
fn main(input) {
  let start = input["start"];
  let times = input["times"];
  let every = input["every"];
  
  let result = [];
  let y = start[0];
  let m = start[1];
  let d = start[2];
  
  for i in times {
    let adj_d = d;
    let adj_m = m;
    let adj_y = y;
    
    let max_day = monthDays(adj_y, adj_m);
    if adj_d > max_day {
      adj_d = max_day;
    }
    
    let day_num = dayNumber(adj_y, adj_m, adj_d);
    let day_of_week = day_num % 7;
    
    if day_of_week == 6 || day_of_week == 0 {
      let next_monday = day_num + (8 - day_of_week) % 7;
      let next_date = dateOf(next_monday);
      if next_date[1] != adj_m {
        let prev_friday = day_num - (day_of_week + 1) % 7;
        let prev_date = dateOf(prev_friday);
        adj_y = prev_date[0];
        adj_m = prev_date[1];
        adj_d = prev_date[2];
      } else {
        adj_y = next_date[0];
        adj_m = next_date[1];
        adj_d = next_date[2];
      }
    }
    
    push(result, [adj_y, adj_m, adj_d]);
    
    m = m + every;
    while m > 12 {
      m = m - 12;
      y = y + 1;
    }
  }
  
  return result;
}

fn monthDays(y, m) {
  if m == 2 && leap(y) { return 29; }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

fn leap(y) {
  return y % 4 == 0 && y % 100 != 0 || y % 400 == 0;
}

fn dayNumber(y, m, d) {
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 { n = n + monthDays(y, k + 1); }
  return n;
}

fn dateOf(n) {
  let y = n / 366 + 1;
  while dayNumber(y + 1, 1, 1) <= n { y = y + 1; }
  n = n - dayNumber(y, 1, 1) + 1;
  let m = 1;
  while n > monthDays(y, m) { n = n - monthDays(y, m); m = m + 1; }
  return [y, m, n];
}
```

### template
```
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
        let pipe = find_char(tag, "|");
        let name = "";
        let other = "";
        if pipe >= 0 {
          name = slice(tag, 0, pipe);
          other = slice(tag, pipe + 1, len(tag));
        } else {
          name = tag;
        }
        let val = values[name];
        if val == null || val == "" {
          if pipe >= 0 {
            result = result + other;
          } else {
            result = result + "?";
          }
        } else {
          result = result + val;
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
  for i in len(s) { if s[i] == c { return i; } }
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
fn main(input) {
  let result = {};
  let computing = {};
  
  for name in input {
    if result[name] == null {
      let val = compute(name, input, result, computing);
      result[name] = val;
    }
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
    val = 0;
    for dep_name in spec[1] {
      let dep_val = result[dep_name];
      if dep_val == null {
        dep_val = compute(dep_name, input, result, computing);
      }
      if dep_val == "loop" {
        val = "loop";
        break;
      }
      if val != "loop" {
        val = val + dep_val;
      }
    }
  } else if spec[0] == "max" {
    val = null;
    for dep_name in spec[1] {
      let dep_val = result[dep_name];
      if dep_val == null {
        dep_val = compute(dep_name, input, result, computing);
      }
      if dep_val == "loop" {
        val = "loop";
        break;
      }
      if dep_val != "loop" {
        if val == null || dep_val > val {
          val = dep_val;
        }
      }
    }
  }
  
  computing[name] = false;
  return val;
}
```

### runoff
```
fn main(input) {
  let names = input["names"];
  let ballots = input["ballots"];
  
  let standing = [];
  for name in names {
    push(standing, name);
  }
  
  let rounds = 0;
  let out = [];
  
  while len(standing) > 1 {
    rounds = rounds + 1;
    let votes = {};
    for name in standing {
      votes[name] = 0;
    }
    
    for ballot in ballots {
      let count = ballot[0];
      let choices = ballot[1];
      for choice in choices {
        let idx = find_in_list(standing, choice);
        if idx >= 0 {
          votes[choice] = votes[choice] + count;
          break;
        }
      }
    }
    
    let total = 0;
    for name in standing {
      total = total + votes[name];
    }
    
    let winner = null;
    for name in standing {
      if votes[name] * 2 > total {
        winner = name;
        break;
      }
    }
    
    if winner != null {
      return {"winner": winner, "rounds": rounds, "out": out};
    }
    
    let min_votes = null;
    let to_remove = "";
    for i in len(standing) {
      let name = standing[i];
      if min_votes == null || votes[name] < min_votes || votes[name] == min_votes && name > to_remove {
        min_votes = votes[name];
        to_remove = name;
      }
    }
    
    push(out, to_remove);
    let idx = find_in_list(standing, to_remove);
    remove(standing, idx);
  }
  
  return {"winner": standing[0], "rounds": rounds, "out": out};
}

fn find_in_list(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
```

### cursor
```
fn main(input) {
  let text = "";
  let cursor = 0;
  
  for key in input {
    if len(key) == 1 {
      let new_text = "";
      for i in cursor {
        new_text = new_text + text[i];
      }
      new_text = new_text + key;
      for i in len(text) - cursor {
        new_text = new_text + text[cursor + i];
      }
      text = new_text;
      cursor = cursor + 1;
    } else if key == "left" {
      if cursor > 0 {
        cursor = cursor - 1;
      }
    } else if key == "right" {
      if cursor < len(text) {
        cursor = cursor + 1;
      }
    } else if key == "home" {
      cursor = 0;
    } else if key == "end" {
      cursor = len(text);
    } else if key == "back" {
      if cursor > 0 {
        let new_text = "";
        for i in cursor - 1 {
          new_text = new_text + text[i];
        }
        for i in len(text) - cursor {
          new_text = new_text + text[cursor + i];
        }
        text = new_text;
        cursor = cursor - 1;
      }
    } else if key == "del" {
      if cursor < len(text) {
        let new_text = "";
        for i in cursor {
          new_text = new_text + text[i];
        }
        for i in len(text) - cursor - 1 {
          new_text = new_text + text[cursor + 1 + i];
        }
        text = new_text;
      }
    } else if key == "word" {
      let start = cursor;
      while start > 0 && text[start - 1] == " " {
        start = start - 1;
      }
      while start > 0 && text[start - 1] != " " {
        start = start - 1;
      }
      let new_text = "";
      for i in start {
        new_text = new_text + text[i];
      }
      for i in len(text) - cursor {
        new_text = new_text + text[cursor + i];
      }
      text = new_text;
      cursor = start;
    }
  }
  
  let result = "";
  for i in cursor {
    result = result + text[i];
  }
  result = result + "|";
  for i in len(text) - cursor {
    result = result + text[cursor + i];
  }
  return result;
}
```

### tennis
```
fn main(input) {
  let games_a = 0;
  let games_b = 0;
  let points_a = 0;
  let points_b = 0;
  let winner = null;
  let tiebreak = false;
  
  for c in input {
    if winner != null {
      break;
    }
    
    if c == "A" {
      points_a = points_a + 1;
    } else {
      points_b = points_b + 1;
    }
    
    let game_won = false;
    let game_winner = "";
    
    if tiebreak {
      if points_a >= 7 && points_a - points_b >= 2 {
        game_won = true;
        game_winner = "A";
      } else if points_b >= 7 && points_b - points_a >= 2 {
        game_won = true;
        game_winner = "B";
      }
    } else {
      if points_a >= 4 && points_a - points_b >= 2 {
        game_won = true;
        game_winner = "A";
      } else if points_b >= 4 && points_b - points_a >= 2 {
        game_won = true;
        game_winner = "B";
      }
    }
    
    if game_won {
      if game_winner == "A" {
        games_a = games_a + 1;
      } else {
        games_b = games_b + 1;
      }
      
      if games_a >= 6 && games_a - games_b >= 2 {
        winner = "A";
      } else if games_b >= 6 && games_b - games_a >= 2 {
        winner = "B";
      } else if games_a == 7 && games_b == 6 {
        winner = "A";
      } else if games_b == 7 && games_a == 6 {
        winner = "B";
      } else if games_a == 6 && games_b == 6 {
        tiebreak = true;
      }
      
      points_a = 0;
      points_b = 0;
    }
  }
  
  let points_str = "";
  if winner != null {
    points_str = "";
  } else if tiebreak {
    points_str = str(points_a) + "-" + str(points_b);
  } else {
    let scores = ["0", "15", "30", "40"];
    if points_a >= 3 && points_b >= 3 {
      if points_a == points_b {
        points_str = "deuce";
      } else if points_a > points_b {
        points_str = "ad A";
      } else {
        points_str = "ad B";
      }
    } else {
      let pa = points_a;
      let pb = points_b;
      if pa > 3 {
        pa = 3;
      }
      if pb > 3 {
        pb = 3;
      }
      points_str = scores[pa] + "-" + scores[pb];
    }
  }
  
  return {"games": [games_a, games_b], "points": points_str, "winner": winner};
}
```

### dice
```
fn main(input) {
  let scores = [];
  let total = 0;
  
  for throw in input {
    if total >= 2000 {
      break;
    }
    
    let score = score_throw(throw);
    push(scores, score);
    
    if score == 0 {
      total = total / 2;
    } else {
      total = total + score;
    }
    
    if total >= 2000 {
      break;
    }
  }
  
  return {"scores": scores, "total": total};
}

fn score_throw(throw) {
  let counts = {};
  for die in throw {
    if counts[die] == null {
      counts[die] = 0;
    }
    counts[die] = counts[die] + 1;
  }
  
  let has_all = true;
  for i in 6 {
    if counts[i + 1] == null {
      has_all = false;
    }
  }
  
  if has_all {
    return 1500;
  }
  
  let score = 0;
  for die in counts {
    let count = counts[die];
    if count >= 3 {
      let base = 100;
      if die == 1 {
        base = 1000;
      }
      let val = base;
      if count == 4 {
        val = val * 2;
      } else if count == 5 {
        val = val * 4;
      } else if count == 6 {
        val = val * 8;
      }
      score = score + val;
    } else if die == 1 {
      score = score + 100 * count;
    } else if die == 5 {
      score = score + 50 * count;
    }
  }
  
  return score;
}
```

### lift
```
fn main(input) {
  let at = input["at"];
  let stops = input["stops"];
  let order = [];
  let times = [];
  let empty = 0;
  
  let served = {};
  let current_floor = at;
  
  for i in len(stops) {
    served[i] = false;
    times[i] = 0;
  }
  
  while len(order) < len(stops) {
    let best = -1;
    let best_dist = null;
    
    for i in len(stops) {
      if served[i] == false {
        let from = stops[i][0];
        let dist = abs(from - current_floor);
        
        if best_dist == null || dist < best_dist || dist == best_dist && (best == -1 || from < stops[best][0]) || dist == best_dist && from == stops[best][0] && i < best {
          best = i;
          best_dist = dist;
        }
      }
    }
    
    if best == -1 {
      break;
    }
    
    let from = stops[best][0];
    let to = stops[best][1];
    
    empty = empty + abs(from - current_floor);
    current_floor = from;
    empty = empty - abs(from - current_floor);
    
    current_floor = from;
    empty = empty + abs(to - current_floor);
    current_floor = to;
    empty = empty - abs(to - current_floor);
    
    current_floor = to;
    
    push(order, best);
    served[best] = true;
    times[best] = abs(from - at) + 2 + abs(to - from) + 2;
    
    let acc = abs(from - at);
    for j in len(order) - 1 {
      let idx = order[j];
      let prev_to = stops[idx][1];
      let next_from = stops[order[j + 1]][0];
      acc = acc + 2 + abs(next_from - prev_to);
    }
    times[best] = acc + 2 + abs(to - from) + 2;
  }
  
  let total_time = 0;
  let total_empty = 0;
  
  let pos = at;
  for idx in order {
    let from = stops[idx][0];
    let to = stops[idx][1];
    
    total_empty = total_empty + abs(from - pos);
    total_time = total_time + abs(from - pos) + 2 + abs(to - from) + 2;
    pos = to;
  }
  
  for i in len(stops) {
    times[i] = 0;
  }
  
  let pos2 = at;
  let elapsed = 0;
  for idx in order {
    let from = stops[idx][0];
    let to = stops[idx][1];
    
    elapsed = elapsed + abs(from - pos2) + 2 + abs(to - from) + 2;
    times[idx] = elapsed;
    pos2 = to;
  }
  
  empty = total_empty;
  
  return {"order": order, "times": times, "empty": empty};
}

fn abs(x) {
  if x < 0 { return 0 - x; }
  return x;
}
```

### versions
```
fn main(input) {
  let have = input["have"];
  let min = input["min"];
  
  let sorted = sort_versions(have);
  
  let best = null;
  for v in sorted {
    if compare_versions(v, min) >= 0 && find_char(v, "-") == -1 {
      best = v;
      break;
    }
  }
  
  return {"sorted": sorted, "best": best};
}

fn sort_versions(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && compare_versions(out[i], out[i - 1]) < 0 {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn compare_versions(a, b) {
  let a_nums = extract_numbers(a);
  let b_nums = extract_numbers(b);
  let a_tag = extract_tag(a);
  let b_tag = extract_tag(b);
  
  for i in 4 {
    let an = 0;
    let bn = 0;
    if i < len(a_nums) {
      an = a_nums[i];
    }
    if i < len(b_nums) {
      bn = b_nums[i];
    }
    if an < bn {
      return -1;
    }
    if an > bn {
      return 1;
    }
  }
  
  if a_tag != "" && b_tag == "" {
    return -1;
  }
  if a_tag == "" && b_tag != "" {
    return 1;
  }
  if a_tag < b_tag {
    return -1;
  }
  if a_tag > b_tag {
    return 1;
  }
  
  return 0;
}

fn extract_numbers(v) {
  let nums = [];
  let dash_pos = find_char(v, "-");
  if dash_pos == -1 {
    dash_pos = len(v);
  }
  let s = slice(v, 0, dash_pos);
  
  let current = "";
  for c in s {
    if c == "." {
      if current != "" {
        push(nums, int(current));
      }
      current = "";
    } else {
      current = current + c;
    }
  }
  if current != "" {
    push(nums, int(current));
  }
  
  return nums;
}

fn extract_tag(v) {
  let dash_pos = find_char(v, "-");
  if dash_pos == -1 {
    return "";
  }
  return slice(v, dash_pos + 1, len(v));
}

fn find_char(s, c) {
  for i in len(s) { if s[i] == c { return i; } }
  return -1;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### stack
```
fn main(input) {
  let width = input["width"];
  let boxes = input["boxes"];
  
  let heights = [];
  for i in width {
    heights[i] = 0;
  }
  
  let skipped = 0;
  let bad = 0;
  let last_box = null;
  
  for box in boxes {
    let col = box[0];
    let wide = box[1];
    let high = box[2];
    
    if col + wide > width {
      skipped = skipped + 1;
      continue;
    }
    
    let base_height = heights[col];
    let level = true;
    for i in wide {
      if heights[col + i] != base_height {
        level = false;
      }
    }
    
    if !level {
      bad = bad + 1;
      if last_box != null {
        let lb_col = last_box[0];
        let lb_wide = last_box[1];
        let lb_high = last_box[2];
        for i in lb_wide {
          heights[lb_col + i] = heights[lb_col + i] - lb_high;
        }
      }
      bad = bad - 1;
      last_box = null;
    } else {
      for i in wide {
        heights[col + i] = heights[col + i] + high;
      }
      last_box = [col, wide, high];
    }
  }
  
  return {"heights": heights, "skipped": skipped, "bad": bad};
}
```

### tax
```
fn main(input) {
  let bands = input["bands"];
  let incomes = input["incomes"];
  
  let taxes = [];
  let loss = 0;
  
  for income in incomes {
    if income < 0 {
      loss = loss - income;
      push(taxes, 0);
    } else {
      let available = income + loss;
      loss = 0;
      
      let tax = 0;
      let prev_limit = 0;
      
      for band in bands {
        let limit = band[0];
        let rate = band[1];
        
        if limit == null {
          let amount = available - prev_limit;
          tax = tax + amount * rate / 100;
        } else {
          if available <= limit {
            let amount = available - prev_limit;
            tax = tax + amount * rate / 100;
            break;
          } else {
            let amount = limit - prev_limit;
            tax = tax + amount * rate / 100;
            prev_limit = limit;
          }
        }
      }
      
      push(taxes, tax);
    }
  }
  
  return {"taxes": taxes, "loss": loss};
}
```

### regions
```
fn main(input) {
  let rows = input;
  let visited = {};
  let regions = [];
  
  for r in len(rows) {
    for c in len(rows[r]) {
      let cell = rows[r][c];
      if cell != "." && visited[str(r) + "," + str(c)] == null {
        let region = bfs(rows, r, c, cell, visited);
        if region[1] >= 2 {
          push(regions, region);
        }
      }
    }
  }
  
  sort_regions(regions);
  return regions;
}

fn bfs(rows, start_r, start_c, letter, visited) {
  let queue = [[start_r, start_c]];
  let head = 0;
  let cells = [];
  let touches = {};
  
  visited[str(start_r) + "," + str(start_c)] = true;
  
  while head < len(queue) {
    let r = queue[head][0];
    let c = queue[head][1];
    head = head + 1;
    
    push(cells, [r, c]);
    
    let dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for dir in dirs {
      let nr = r + dir[0];
      let nc = c + dir[1];
      
      if nr >= 0 && nr < len(rows) && nc >= 0 && nc < len(rows[0]) {
        let neighbor = rows[nr][nc];
        
        if neighbor == letter && visited[str(nr) + "," + str(nc)] == null {
          visited[str(nr) + "," + str(nc)] = true;
          push(queue, [nr, nc]);
        } else if neighbor != letter && neighbor != "." {
          touches[neighbor] = true;
        }
      }
    }
  }
  
  return [letter, len(cells), len(keys(touches))];
}

fn sort_regions(regions) {
  let i = 1;
  while i < len(regions) {
    let j = i;
    while j > 0 && compare_regions(regions[j], regions[j - 1]) < 0 {
      let t = regions[j];
      regions[j] = regions[j - 1];
      regions[j - 1] = t;
      j = j - 1;
    }
    i = i + 1;
  }
}

fn compare_regions(a, b) {
  if a[1] > b[1] {
    return -1;
  }
  if a[1] < b[1] {
    return 1;
  }
  if a[0] < b[0] {
    return -1;
  }
  if a[0] > b[0] {
    return 1;
  }
  return 0;
}

fn keys(m) {
  let ks = [];
  for k in m {
    push(ks, k);
  }
  return ks;
}
```

### words
```
fn main(input) {
  let n = input;
  
  if n == 0 {
    return "zero";
  }
  
  let result = "";
  if n < 0 {
    result = "minus ";
    n = 0 - n;
  }
  
  let thousands = n / 1000;
  let remainder = n % 1000;
  
  if thousands > 0 {
    result = result + convert_hundreds(thousands) + " thousand";
    if remainder > 0 {
      result = result + ", " + convert_hundreds(remainder);
    }
  } else {
    result = result + convert_hundreds(remainder);
  }
  
  return result;
}

fn convert_hundreds(n) {
  let result = "";
  
  let hundreds = n / 100;
  let remainder = n % 100;
  
  if hundreds > 0 {
    result = convert_unit(hundreds) + " hundred";
    if remainder > 0 {
      result = result + " and " + convert_tens(remainder);
    }
  } else {
    result = convert_tens(remainder);
  }
  
  return result;
}

fn convert_tens(n) {
  if n == 0 {
    return "";
  }
  if n < 10 {
    return convert_unit(n);
  }
  if n < 20 {
    return convert_teen(n);
  }
  
  let tens = n / 10;
  let unit = n % 10;
  
  let tens_name = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"][tens];
  
  if unit == 0 {
    return tens_name;
  }
  
  return tens_name + "-" + convert_unit(unit);
}

fn convert_unit(n) {
  return ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n];
}

fn convert_teen(n) {
  return ["ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"][n - 10];
}
```

### install
```
fn main(input) {
  let needs = input["needs"];
  let ask = input["ask"];
  
  let installed = [];
  let failed = [];
  let installing = {};
  
  for pkg in ask {
    if !install_pkg(pkg, needs, installed, installing) {
      push(failed, pkg);
    }
  }
  
  return {"installed": installed, "failed": failed};
}

fn install_pkg(pkg, needs, installed, installing) {
  if in_list(installed, pkg) {
    return true;
  }
  
  if installing[pkg] == true {
    return false;
  }
  
  if needs[pkg] == null {
    return false;
  }
  
  installing[pkg] = true;
  
  for dep in needs[pkg] {
    if !install_pkg(dep, needs, installed, installing) {
      installing[pkg] = false;
      return false;
    }
  }
  
  push(installed, pkg);
  installing[pkg] = false;
  return true;
}

fn in_list(xs, v) {
  for x in xs {
    if x == v {
      return true;
    }
  }
  return false;
}
```

### poker
```
fn main(input) {
  let kinds = [];
  let best = null;
  
  for i in len(input) {
    let hand = input[i];
    let kind = classify(hand);
    push(kinds, kind);
    
    if best == null || is_better(hand, input[best]) {
      best = i;
    }
  }
  
  if len(input) == 0 {
    best = null;
  }
  
  return {"kinds": kinds, "best": best};
}

fn classify(hand) {
  let ranks = [];
  let suits = [];
  
  for card in hand {
    push(ranks, card[0]);
    push(suits, card[1]);
  }
  
  let is_flush = true;
  for i in len(suits) {
    if suits[i] != suits[0] {
      is_flush = false;
    }
  }
  
  let sorted_ranks = sort_ranks(ranks);
  let is_straight = check_straight(sorted_ranks);
  
  if is_straight && is_flush {
    return "straight flush";
  }
  
  let counts = count_ranks(ranks);
  
  if has_count(counts, 4) {
    return "four";
  }
  
  if has_count(counts, 3) && has_count(counts, 2) {
    return "full house";
  }
  
  if is_flush {
    return "flush";
  }
  
  if is_straight {
    return "straight";
  }
  
  if has_count(counts, 3) {
    return "three";
  }
  
  if count_pairs(counts) == 2 {
    return "two pair";
  }
  
  if has_count(counts, 2) {
    return "pair";
  }
  
  return "high";
}

fn sort_ranks(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && rank_value(out[i]) < rank_value(out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn rank_value(r) {
  if r == "A" { return 14; }
  if r == "K" { return 13; }
  if r == "Q" { return 12; }
  if r == "J" { return 11; }
  if r == "T" { return 10; }
  return int(r);
}

fn check_straight(sorted_ranks) {
  let prev = rank_value(sorted_ranks[0]);
  for i in len(sorted_ranks) - 1 {
    let curr = rank_value(sorted_ranks[i + 1]);
    if curr != prev - 1 {
      return false;
    }
    prev = curr;
  }
  
  if rank_value(sorted_ranks[0]) == 14 && rank_value(sorted_ranks[4]) == 2 {
    return true;
  }
  
  return true;
}

fn count_ranks(ranks) {
  let counts = {};
  for r in ranks {
    if counts[r] == null {
      counts[r] = 0;
    }
    counts[r] = counts[r] + 1;
  }
  return counts;
}

fn has_count(counts, c) {
  for k in counts {
    if counts[k] == c {
      return true;
    }
  }
  return false;
}

fn count_pairs(counts) {
  let pairs = 0;
  for k in counts {
    if counts[k] == 2 {
      pairs = pairs + 1;
    }
  }
  return pairs;
}

fn is_better(hand1, hand2) {
  let kind1 = classify(hand1);
  let kind2 = classify(hand2);
  
  let kinds_order = ["high", "pair", "two pair", "three", "straight", "flush", "full house", "four", "straight flush"];
  let idx1 = find_in_list(kinds_order, kind1);
  let idx2 = find_in_list(kinds_order, kind2);
  
  if idx1 > idx2 {
    return true;
  }
  if idx1 < idx2 {
    return false;
  }
  
  let high1 = get_high_card(hand1);
  let high2 = get_high_card(hand2);
  
  return high1 > high2;
}

fn find_in_list(xs, v) {
  for i in len(xs) {
    if xs[i] == v {
      return i;
    }
  }
  return -1;
}

fn get_high_card(hand) {
  let max_val = 0;
  for card in hand {
    let val = rank_value(card[0]);
    if val > max_val {
      max_val = val;
    }
  }
  return max_val;
}
```

### csv
```
fn main(input) {
  let lines = split_lines(input);
  
  if len(lines) == 0 {
    return [];
  }
  
  let result = [];
  let expected_fields = -1;
  
  for line in lines {
    if line == "" {
      continue;
    }
    
    let fields = parse_line(line);
    if fields == null {
      return null;
    }
    
    if expected_fields == -1 {
      expected_fields = len(fields);
    } else if len(fields) != expected_fields {
      return null;
    }
    
    push(result, fields);
  }
  
  return result;
}

fn split_lines(input) {
  let lines = [];
  let current = "";
  for c in input {
    if c == "\n" {
      push(lines, current);
      current = "";
    } else {
      current = current + c;
    }
  }
  push(lines, current);
  return lines;
}

fn parse_line(line) {
  let fields = [];
  let current = "";
  let in_quotes = false;
  let i = 0;
  
  while i < len(line) {
    let c = line[i];
    
    if !in_quotes {
      if c == "\"" {
        if current == "" {
          in_quotes = true;
        } else {
          return null;
        }
      } else if c == "," {
        push(fields, current);
        current = "";
      } else {
        current = current + c;
      }
    } else {
      if c == "\"" {
        if i + 1 < len(line) && line[i + 1] == "\"" {
          current = current + "\"";
          i = i + 1;
        } else {
          in_quotes = false;
          if i + 1 < len(line) && line[i + 1] != "," && line[i + 1] != "\n" {
            return null;
          }
        }
      } else {
        current = current + c;
      }
    }
    
    i = i + 1;
  }
  
  if in_quotes {
    return null;
  }
  
  push(fields, current);
  return fields;
}
```

### packer
```
fn main(input) {
  let packed = "";
  let i = 0;
  
  while i < len(input) {
    let best_len = 0;
    let best_count = 0;
    
    for piece_len in 3 {
      if i + piece_len > len(input) {
        continue;
      }
      
      let piece = slice(input, i, i + piece_len + 1);
      let count = 1;
      let pos = i + piece_len + 1;
      
      while pos + piece_len + 1 <= len(input) && slice(input, pos, pos + piece_len + 1) == piece {
        count = count + 1;
        pos = pos + piece_len + 1;
      }
      
      if count * (piece_len + 1) >= 4 && count * (piece_len + 1) > best_count * (best_len + 1) {
        best_len = piece_len + 1;
        best_count = count;
      }
    }
    
    if best_count > 1 {
      let piece = slice(input, i, i + best_len);
      packed = packed + "(" + piece + str(best_count) + ")";
      i = i + best_len * best_count;
    } else {
      packed = packed + input[i];
      i = i + 1;
    }
  }
  
  let saved = len(input) - len(packed);
  return {"packed": packed, "saved": saved};
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### recipe
```
fn main(input) {
  let store = input["store"];
  let rules = input["rules"];
  let want = input["want"];
  
  let runs = {};
  let missing = {};
  
  get_item(want[0], want[1], store, rules, runs, missing);
  
  return {"runs": runs, "missing": missing};
}

fn get_item(item, count, store, rules, runs, missing) {
  if store[item] == null {
    store[item] = 0;
  }
  
  let taken = store[item];
  if taken > count {
    taken = count;
  }
  
  store[item] = store[item] - taken;
  count = count - taken;
  
  if count == 0 {
    return;
  }
  
  if rules[item] == null {
    if missing[item] == null {
      missing[item] = 0;
    }
    missing[item] = missing[item] + count;
    return;
  }
  
  let rule = rules[item];
  let makes = rule["makes"];
  let from = rule["from"];
  
  let runs_needed = (count + makes - 1) / makes;
  
  if runs[item] == null {
    runs[item] = 0;
  }
  runs[item] = runs[item] + runs_needed;
  
  for ingredient in from {
    let needed = from[ingredient] * runs_needed;
    get_item(ingredient, needed, store, rules, runs, missing);
  }
  
  store[item] = store[item] + makes * runs_needed - count;
}
```

### shifts
```
fn main(input) {
  let pay = [];
  let total_minutes = 0;
  
  for shift in input {
    let start_time = shift[0];
    let end_time = shift[1];
    
    let start_minutes = time_to_minutes(start_time);
    let end_minutes = time_to_minutes(end_time);
    
    if end_minutes <= start_minutes {
      end_minutes = end_minutes + 1440;
    }
    
    let duration = end_minutes - start_minutes;
    let shift_pay = 0;
    
    let break_minutes = 0;
    if duration > 360 {
      break_minutes = 30;
    }
    
    let paid_minutes = duration - break_minutes;
    
    for minute in paid_minutes {
      let actual_minute = start_minutes + break_minutes + minute;
      let hour = (actual_minute / 60) % 24;
      
      let rate = 1;
      if hour >= 22 || hour < 6 {
        rate = 2;
      }
      
      if minute >= 480 {
        rate = rate + 1;
      }
      
      shift_pay = shift_pay + rate;
    }
    
    push(pay, shift_pay);
    total_minutes = total_minutes + paid_minutes;
  }
  
  let hours = total_minutes / 60;
  let mins = total_minutes % 60;
  let total_str = str(hours) + ":" + pad(mins, 2);
  
  return {"pay": pay, "total": total_str};
}

fn time_to_minutes(time_str) {
  let colon_pos = find_char(time_str, ":");
  let hours = int(slice(time_str, 0, colon_pos));
  let minutes = int(slice(time_str, colon_pos + 1, len(time_str)));
  return hours * 60 + minutes;
}

fn find_char(s, c) {
  for i in len(s) { if s[i] == c { return i; } }
  return -1;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}

fn pad(n, w) {
  let s = str(n);
  while len(s) < w { s = "0" + s; }
  return s;
}
```