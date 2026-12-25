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
  let books = {};
  let readers = {};
  let refused = [];
  let fines = {};
  
  for idx in len(input) {
    let event = input[idx];
    let day = event[0];
    let kind = event[1];
    let who = event[2];
    let title = event[3];
    
    if kind == "borrow" {
      if books[title] != null {
        refused = refused + [idx];
      } else if readers[who] == null {
        readers[who] = [];
        books[title] = [day, who];
      } else if len(readers[who]) >= 2 {
        refused = refused + [idx];
      } else {
        let has_old = false;
        for b in readers[who] {
          if day - b[1] > 14 {
            has_old = true;
          }
        }
        if has_old {
          refused = refused + [idx];
        } else {
          if readers[who] == null { readers[who] = []; }
          push(readers[who], [title, day]);
          books[title] = [day, who];
        }
      }
    } else if kind == "return" {
      if readers[who] == null {
        refused = refused + [idx];
      } else {
        let found = -1;
        for i in len(readers[who]) {
          if readers[who][i][0] == title {
            found = i;
          }
        }
        if found == -1 {
          refused = refused + [idx];
        } else {
          let borrow_day = readers[who][found][1];
          let overdue = day - borrow_day - 14;
          if overdue > 0 {
            let fine = overdue;
            if fine > 10 { fine = 10; }
            if fines[who] == null { fines[who] = 0; }
            fines[who] = fines[who] + fine;
          }
          remove(readers[who], found);
          remove(books, title);
        }
      }
    }
  }
  
  let out_titles = [];
  for title in books {
    push(out_titles, title);
  }
  out_titles = sort(out_titles);
  
  let fines_list = [];
  for who in fines {
    push(fines_list, [who, fines[who]]);
  }
  fines_list = sort_fines(fines_list);
  
  return {"refused": refused, "fines": fines_list, "out": out_titles};
}

fn sort(xs) {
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
```

### limiter
```
fn main(input) {
  let limit = input["limit"];
  let window = input["window"];
  let calls = input["calls"];
  let let_through = [];
  let counts = {};
  let refused = {};
  
  for call in calls {
    let second = call[0];
    let user = call[1];
    
    if counts[user] == null { counts[user] = []; }
    
    let valid_count = 0;
    let new_times = [];
    for t in counts[user] {
      if second - window < t {
        valid_count = valid_count + 1;
        push(new_times, t);
      }
    }
    counts[user] = new_times;
    
    if valid_count < limit {
      push(let_through, true);
      push(counts[user], second);
    } else {
      push(let_through, false);
      if refused[user] == null { refused[user] = 0; }
      refused[user] = refused[user] + 1;
    }
  }
  
  let worst = null;
  let worst_count = 0;
  for user in refused {
    if refused[user] > worst_count {
      worst = user;
      worst_count = refused[user];
    } else if refused[user] == worst_count && (worst == null || user < worst) {
      worst = user;
    }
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
    if c >= "0" && c <= "9" {
      let num = "";
      while i < len(program) && program[i] >= "0" && program[i] <= "9" {
        num = num + program[i];
        i = i + 1;
      }
      let count = int(num);
      if i < len(program) {
        let cmd = program[i];
        for k in count {
          if cmd == "F" {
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
          } else if cmd == "L" {
            facing = facing - 1;
            if facing < 0 { facing = 3; }
          } else if cmd == "R" {
            facing = facing + 1;
            if facing > 3 { facing = 0; }
          }
        }
        i = i + 1;
      }
    } else if c == "F" {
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
    } else {
      i = i + 1;
    }
  }
  
  let facing_name = "up";
  if facing == 1 { facing_name = "right"; }
  else if facing == 2 { facing_name = "down"; }
  else if facing == 3 { facing_name = "left"; }
  
  return {"at": [row, col], "facing": facing_name, "bumps": bumps, "seen": len(seen)};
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
      if p[1] < end && p[2] > start {
        push(overlaps, i);
      }
    }
    
    if len(overlaps) == 0 {
      push(plan, [name, start, end]);
    } else {
      let can_add = true;
      for idx in overlaps {
        if plan[idx][2] <= start || plan[idx][1] >= end {
          if rank <= plan[idx][1] {
            can_add = false;
          }
        }
      }
      
      let max_overlap_rank = 0;
      for idx in overlaps {
        if plan[idx][1] > max_overlap_rank {
          max_overlap_rank = plan[idx][1];
        }
      }
      
      if rank > max_overlap_rank {
        let to_throw = [];
        for idx in overlaps {
          if plan[idx][1] <= rank {
            push(to_throw, plan[idx][0]);
          }
        }
        to_throw = sort_by_start(plan, overlaps);
        for t in to_throw {
          push(thrown, t);
        }
        for idx in overlaps {
          remove(plan, idx);
        }
        push(plan, [name, start, end]);
      } else {
        push(rejected, name);
      }
    }
  }
  
  return {"plan": plan, "rejected": rejected, "thrown": thrown};
}

fn sort_by_start(plan, indices) {
  let result = [];
  for idx in indices {
    push(result, plan[idx][0]);
  }
  return result;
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
    let max_day = monthDays(y, m);
    let day = d;
    if day > max_day { day = max_day; }
    
    let dow = dayNumber(y, m, day) % 7;
    if dow == 6 || dow == 0 {
      let next_monday_day = day + (1 - dow + 7) % 7;
      if next_monday_day > max_day {
        day = day - 2;
        if day < 1 { day = 1; }
      } else {
        day = next_monday_day;
      }
    }
    
    push(result, [y, m, day]);
    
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
  for k in m - 1 {
    n = n + monthDays(y, k + 1);
  }
  return n;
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
        if j >= len(text) { return null; }
        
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
  for k in b - a {
    out = out + s[a + k];
  }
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
      compute(input, name, result, computing);
    }
  }
  
  return result;
}

fn compute(input, name, result, computing) {
  if result[name] != null { return; }
  if computing[name] == true { result[name] = "loop"; return; }
  
  let cell = input[name];
  if cell == null { result[name] = 0; return; }
  
  computing[name] = true;
  
  if cell[0] == "num" {
    result[name] = cell[1];
  } else if cell[0] == "sum" {
    let names = cell[1];
    let sum = 0;
    for n in names {
      if input[n] == null {
        sum = sum + 0;
      } else {
        compute(input, n, result, computing);
        if result[n] == "loop" {
          result[name] = "loop";
          computing[name] = false;
          return;
        }
        sum = sum + result[n];
      }
    }
    result[name] = sum;
  } else if cell[0] == "max" {
    let names = cell[1];
    let max = null;
    for n in names {
      if input[n] == null {
        if max == null { max = 0; }
      } else {
        compute(input, n, result, computing);
        if result[n] == "loop" {
          result[name] = "loop";
          computing[name] = false;
          return;
        }
        if max == null || result[n] > max { max = result[n]; }
      }
    }
    result[name] = max;
  }
  
  computing[name] = false;
}
```

### runoff
```
fn main(input) {
  let names = input["names"];
  let ballots = input["ballots"];
  let standing = {};
  for n in names { standing[n] = true; }
  let rounds = 0;
  let out = [];
  
  while true {
    let count = {};
    for n in names { count[n] = 0; }
    
    for ballot in ballots {
      let c = ballot[0];
      let choices = ballot[1];
      let found = false;
      for choice in choices {
        if standing[choice] == true {
          count[choice] = count[choice] + c;
          found = true;
          break;
        }
      }
    }
    
    rounds = rounds + 1;
    
    let standing_names = [];
    let total = 0;
    for n in names {
      if standing[n] == true {
        push(standing_names, n);
        total = total + count[n];
      }
    }
    
    if len(standing_names) <= 1 {
      return {"winner": standing_names[0], "rounds": rounds, "out": out};
    }
    
    let winner = null;
    for n in standing_names {
      if count[n] * 2 > total {
        winner = n;
        break;
      }
    }
    
    if winner != null {
      return {"winner": winner, "rounds": rounds, "out": out};
    }
    
    let min_count = total;
    for n in standing_names {
      if count[n] < min_count { min_count = count[n]; }
    }
    
    let to_remove = "";
    for n in standing_names {
      if count[n] == min_count {
        if to_remove == "" || n > to_remove { to_remove = n; }
      }
    }
    
    standing[to_remove] = false;
    push(out, to_remove);
  }
}
```

### cursor
```
fn main(input) {
  let text = "";
  let pos = 0;
  
  for key in input {
    if len(key) == 1 && key != " " || key == " " {
      text = slice_insert(text, pos, key);
      pos = pos + 1;
    } else if key == "left" {
      if pos > 0 { pos = pos - 1; }
    } else if key == "right" {
      if pos < len(text) { pos = pos + 1; }
    } else if key == "home" {
      pos = 0;
    } else if key == "end" {
      pos = len(text);
    } else if key == "back" {
      if pos > 0 {
        text = slice(text, 0, pos - 1) + slice(text, pos, len(text));
        pos = pos - 1;
      }
    } else if key == "del" {
      if pos < len(text) {
        text = slice(text, 0, pos) + slice(text, pos + 1, len(text));
      }
    } else if key == "word" {
      let back = pos;
      while back > 0 && text[back - 1] == " " {
        back = back - 1;
      }
      while back > 0 && text[back - 1] != " " {
        back = back - 1;
      }
      text = slice(text, 0, back) + slice(text, pos, len(text));
      pos = back;
    }
  }
  
  let result = slice(text, 0, pos) + "|" + slice(text, pos, len(text));
  return result;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a {
    out = out + s[a + k];
  }
  return out;
}

fn slice_insert(s, p, c) {
  return slice(s, 0, p) + c + slice(s, p, len(s));
}
```

### tennis
```
fn main(input) {
  let games = [0, 0];
  let points = [0, 0];
  let winner = null;
  let tiebreak = false;
  
  for c in input {
    if winner != null { break; }
    
    let player = 0;
    if c == "B" { player = 1; }
    
    points[player] = points[player] + 1;
    
    if tiebreak {
      if points[player] >= 7 && points[player] - points[1 - player] >= 2 {
        games[player] = games[player] + 1;
        winner = c;
        points = [0, 0];
        tiebreak = false;
      } else if points[0] >= 7 || points[1] >= 7 {
        tiebreak = true;
      }
    } else {
      if points[player] >= 4 && points[player] - points[1 - player] >= 2 {
        games[player] = games[player] + 1;
        points = [0, 0];
      }
    }
    
    if games[0] >= 6 || games[1] >= 6 {
      if games[0] == 6 && games[1] == 6 {
        tiebreak = true;
        points = [0, 0];
      } else if games[0] >= 6 && games[0] - games[1] >= 2 {
        winner = "A";
        points = [];
      } else if games[1] >= 6 && games[1] - games[0] >= 2 {
        winner = "B";
        points = [];
      } else if games[0] == 7 && games[1] == 6 {
        winner = "A";
        points = [];
      } else if games[1] == 7 && games[0] == 6 {
        winner = "B";
        points = [];
      }
    }
  }
  
  let points_str = "";
  if winner != null {
    points_str = "";
  } else if tiebreak {
    points_str = str(points[0]) + "-" + str(points[1]);
  } else {
    let p = ["0", "15", "30", "40"];
    if points[0] < 3 || points[1] < 3 {
      points_str = p[points[0]] + "-" + p[points[1]];
    } else if points[0] == points[1] {
      points_str = "deuce";
    } else if points[0] > points[1] {
      points_str = "ad A";
    } else {
      points_str = "ad B";
    }
  }
  
  return {"games": games, "points": points_str, "winner": winner};
}
```

### dice
```
fn main(input) {
  let total = 0;
  let scores = [];
  
  for throw in input {
    let score = score_throw(throw);
    push(scores, score);
    
    if score == 0 {
      total = total / 2;
    } else {
      total = total + score;
    }
    
    if total >= 2000 { break; }
  }
  
  return {"scores": scores, "total": total};
}

fn score_throw(throw) {
  let counts = {};
  for die in throw {
    if counts[die] == null { counts[die] = 0; }
    counts[die] = counts[die] + 1;
  }
  
  if len(counts) == 6 { return 1500; }
  
  let score = 0;
  for die in counts {
    let count = counts[die];
    if count >= 3 {
      let base = 100;
      if die == 1 { base = 1000; }
      score = score + base;
      if count == 4 { score = score + base; }
      if count == 5 { score = score + base; }
      if count == 6 { score = score + base; }
    } else {
      if die == 1 { score = score + count * 100; }
      if die == 5 { score = score + count * 50; }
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
  let times = [0, 0, 0];
  let empty = 0;
  let done = {};
  let person_in = -1;
  let person_at = at;
  
  for i in len(stops) { done[i] = false; times[i] = 0; }
  
  while len(order) < len(stops) {
    let best = -1;
    let best_dist = 1000000;
    let best_from = -1;
    let best_idx = -1;
    
    for i in len(stops) {
      if done[i] == false {
        let from = stops[i][0];
        let to = stops[i][1];
        let dist = from - at;
        if dist < 0 { dist = -dist; }
        
        if best == -1 || dist < best_dist || dist == best_dist && from < best_from || dist == best_dist && from == best_from && i < best_idx {
          best = i;
          best_dist = dist;
          best_from = from;
          best_idx = i;
        }
      }
    }
    
    if best == -1 { break; }
    
    let from = stops[best][0];
    let to = stops[best][1];
    
    empty = empty + abs(at - from);
    at = from;
    empty = empty + 2;
    at = to;
    done[best] = true;
    push(order, best);
    times[best] = empty;
  }
  
  return {"order": order, "times": times, "empty": empty};
}

fn abs(x) {
  if x < 0 { return -x; }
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
      if best == null { best = v; }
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
  let a_nums = extract_nums(a);
  let b_nums = extract_nums(b);
  let a_tag = extract_tag(a);
  let b_tag = extract_tag(b);
  
  for i in len(a_nums) {
    let an = a_nums[i];
    let bn = 0;
    if i < len(b_nums) { bn = b_nums[i]; }
    if an < bn { return -1; }
    if an > bn { return 1; }
  }
  
  for i in len(b_nums) {
    if i >= len(a_nums) { return -1; }
  }
  
  if a_tag != "" && b_tag == "" { return -1; }
  if a_tag == "" && b_tag != "" { return 1; }
  if a_tag < b_tag { return -1; }
  if a_tag > b_tag { return 1; }
  
  return 0;
}

fn extract_nums(v) {
  let nums = [];
  let i = 0;
  while i < len(v) && v[i] != "-" {
    let num = "";
    while i < len(v) && v[i] >= "0" && v[i] <= "9" {
      num = num + v[i];
      i = i + 1;
    }
    if num != "" { push(nums, int(num)); }
    if i < len(v) && v[i] == "." { i = i + 1; }
  }
  return nums;
}

fn extract_tag(v) {
  let i = 0;
  while i < len(v) && v[i] != "-" { i = i + 1; }
  if i < len(v) { return slice_str(v, i + 1, len(v)); }
  return "";
}

fn find_char(s, c) {
  for i in len(s) {
    if s[i] == c { return i; }
  }
  return -1;
}

fn slice_str(s, a, b) {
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
  for i in width { push(heights, 0); }
  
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
    
    let base = 0;
    let level = true;
    for c in wide {
      let h = heights[col + c];
      if base == 0 { base = h; }
      if h != base { level = false; }
      if h > base { base = h; }
    }
    
    if !level {
      bad = bad + 1;
      if len(heights) > 0 {
        let last_col = -1;
        for i in width {
          if heights[i] > 0 { last_col = i; }
        }
        if last_col >= 0 { heights[last_col] = heights[last_col] - 1; }
      }
    } else {
      for c in wide {
        heights[col + c] = base + high;
      }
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
      let taxable = income - loss;
      if taxable < 0 { taxable = 0; }
      loss = 0;
      
      let tax = 0;
      let prev = 0;
      for band in bands {
        let up_to = band[0];
        let percent = band[1];
        
        let cur = up_to;
        if up_to == null { cur = taxable; }
        if cur > taxable { cur = taxable; }
        
        if cur > prev {
          let part_tax = (cur - prev) * percent / 100;
          tax = tax + part_tax;
        }
        
        if up_to == null || cur == taxable { break; }
        prev = cur;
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
  let visited = {};
  let regions = [];
  
  for r in len(input) {
    for c in len(input[r]) {
      let cell = input[r][c];
      if cell != "." && visited[str(r) + "," + str(c)] == null {
        let size = 0;
        let touches = {};
        flood_fill(input, r, c, cell, visited, size, touches, regions);
      }
    }
  }
  
  let result = [];
  for region in regions {
    if region[1] >= 2 {
      push(result, region);
    }
  }
  
  result = sort_regions(result);
  return result;
}

fn flood_fill(input, r, c, cell, visited, size, touches, regions) {
  let stack = [[r, c]];
  let local_visited = {};
  let local_size = 0;
  let local_touches = {};
  
  while len(stack) > 0 {
    let pos = remove(stack, len(stack) - 1);
    let cr = pos[0];
    let cc = pos[1];
    
    if local_visited[str(cr) + "," + str(cc)] == true { continue; }
    local_visited[str(cr) + "," + str(cc)] = true;
    visited[str(cr) + "," + str(cc)] = true;
    local_size = local_size + 1;
    
    let dirs = [[cr - 1, cc], [cr + 1, cc], [cr, cc - 1], [cr, cc + 1]];
    for dir in dirs {
      let nr = dir[0];
      let nc = dir[1];
      if nr >= 0 && nr < len(input) && nc >= 0 && nc < len(input[0]) {
        let next_cell = input[nr][nc];
        if next_cell == "." {
        } else if next_cell == cell {
          if local_visited[str(nr) + "," + str(nc)] == null {
            push(stack, [nr, nc]);
          }
        } else {
          local_touches[next_cell] = true;
        }
      }
    }
  }
  
  let touches_count = len(local_touches);
  push(regions, [cell, local_size, touches_count, r, c]);
}

fn sort_regions(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && compare_regions(out[i], out[i - 1]) < 0 {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn compare_regions(a, b) {
  if a[1] != b[1] { return b[1] - a[1]; }
  if a[0] != b[0] { return a[0] < b[0] ? -1 : 1; }
  if a[3] != b[3] { return a[3] - b[3]; }
  return a[4] - b[4];
}
```

### words
```
fn main(input) {
  if input == 0 { return "zero"; }
  let negative = false;
  let n = input;
  if n < 0 { negative = true; n = -n; }
  
  let result = num_to_words(n);
  if negative { result = "minus " + result; }
  return result;
}

fn num_to_words(n) {
  let ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  let tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  
  if n < 20 { return ones[n]; }
  if n < 100 {
    let t = n / 10;
    let o = n % 10;
    let result = tens[t];
    if o > 0 { result = result + "-" + ones[o]; }
    return result;
  }
  if n < 1000 {
    let h = n / 100;
    let rest = n % 100;
    let result = ones[h] + " hundred";
    if rest > 0 { result = result + " and " + num_to_words(rest); }
    return result;
  }
  
  let t = n / 1000;
  let rest = n % 1000;
  let result = ones[t] + " thousand";
  if rest > 0 {
    if rest < 100 { result = result + " and " + num_to_words(rest); }
    else { result = result + ", " + num_to_words(rest); }
  }
  return result;
}
```

### install
```
fn main(input) {
  let needs = input["needs"];
  let ask = input["ask"];
  let installed = [];
  let failed = [];
  let done = {};
  
  for pkg in ask {
    if !install_package(pkg, needs, installed, done, {}) {
      push(failed, pkg);
    }
  }
  
  return {"installed": installed, "failed": failed};
}

fn install_package(pkg, needs, installed, done, in_progress) {
  if done[pkg] == true { return true; }
  if in_progress[pkg] == true { return false; }
  if needs[pkg] == null { return false; }
  
  in_progress[pkg] = true;
  
  let pkg_needs = needs[pkg];
  for dep in pkg_needs {
    if !install_package(dep, needs, installed, done, in_progress) {
      return false;
    }
  }
  
  in_progress[pkg] = false;
  done[pkg] = true;
  push(installed, pkg);
  return true;
}
```

### poker
```
fn main(input) {
  let kinds = [];
  let best = null;
  let best_rank = 10;
  
  for i in len(input) {
    let hand = input[i];
    let kind = classify_hand(hand);
    push(kinds, kind);
    
    let rank = get_rank(kind);
    if rank < best_rank {
      best = i;
      best_rank = rank;
    }
  }
  
  return {"kinds": kinds, "best": best};
}

fn classify_hand(hand) {
  let ranks = [0, 0, 0, 0, 0];
  let suits = [0, 0, 0, 0, 0];
  
  for i in 5 {
    let card = hand[i];
    let r = get_rank_value(card[0]);
    let s = get_suit_value(card[1]);
    ranks[i] = r;
    suits[i] = s;
  }
  
  let is_flush = suits[0] == suits[1] && suits[1] == suits[2] && suits[2] == suits[3] && suits[3] == suits[4];
  let is_straight = is_straight_check(ranks);
  
  let counts = {};
  for r in ranks {
    if counts[r] == null { counts[r] = 0; }
    counts[r] = counts[r] + 1;
  }
  
  let groups = [];
  for c in counts {
    push(groups, counts[c]);
  }
  
  if is_straight && is_flush { return "straight flush"; }
  if has_count(groups, 4) { return "four"; }
  if has_count(groups, 3) && has_count(groups, 2) { return "full house"; }
  if is_flush { return "flush"; }
  if is_straight { return "straight"; }
  if has_count(groups, 3) { return "three"; }
  if count_pairs(groups) == 2 { return "two pair"; }
  if has_count(groups, 2) { return "pair"; }
  return "high";
}

fn get_rank_value(c) {
  if c == "2" { return 2; }
  if c == "3" { return 3; }
  if c == "4" { return 4; }
  if c == "5" { return 5; }
  if c == "6" { return 6; }
  if c == "7" { return 7; }
  if c == "8" { return 8; }
  if c == "9" { return 9; }
  if c == "T" { return 10; }
  if c == "J" { return 11; }
  if c == "Q" { return 12; }
  if c == "K" { return 13; }
  if c == "A" { return 14; }
  return 0;
}

fn get_suit_value(c) {
  if c == "C" { return 0; }
  if c == "D" { return 1; }
  if c == "H" { return 2; }
  if c == "S" { return 3; }
  return 0;
}

fn is_straight_check(ranks) {
  let sorted = sort_array(ranks);
  let is_normal = true;
  for i in 4 {
    if sorted[i + 1] - sorted[i] != 1 { is_normal = false; }
  }
  if is_normal { return true; }
  if sorted[0] == 2 && sorted[1] == 3 && sorted[2] == 4 && sorted[3] == 5 && sorted[4] == 14 { return true; }
  return false;
}

fn sort_array(xs) {
  let out = [];
  for x in xs { push(out, x); }
  for i in len(out) {
    for j in len(out) - i - 1 {
      if out[j] > out[j + 1] {
        let t = out[j];
        out[j] = out[j + 1];
        out[j + 1] = t;
      }
    }
  }
  return out;
}

fn has_count(groups, c) {
  for g in groups { if g == c { return true; } }
  return false;
}

fn count_pairs(groups) {
  let count = 0;
  for g in groups { if g == 2 { count = count + 1; } }
  return count;
}

fn get_rank(kind) {
  if kind == "straight flush" { return 0; }
  if kind == "four" { return 1; }
  if kind == "full house" { return 2; }
  if kind == "flush" { return 3; }
  if kind == "straight" { return 4; }
  if kind == "three" { return 5; }
  if kind == "two pair" { return 6; }
  if kind == "pair" { return 7; }
  if kind == "high" { return 8; }
  return 9;
}
```

### csv
```
fn main(input) {
  let lines = split_lines(input);
  if len(lines) == 0 { return []; }
  
  let result = [];
  let expected_fields = -1;
  
  for line in lines {
    if line == "" { continue; }
    let fields = parse_line(line);
    if fields == null { return null; }
    
    if expected_fields == -1 { expected_fields = len(fields); }
    if len(fields) != expected_fields { return null; }
    push(result, fields);
  }
  
  return result;
}

fn split_lines(s) {
  let lines = [];
  let current = "";
  for c in s {
    if c == "\n" { push(lines, current); current = ""; }
    else { current = current + c; }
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
    if in_quotes {
      if c == "\"" {
        if i + 1 < len(line) && line[i + 1] == "\"" {
          current = current + "\"";
          i = i + 2;
        } else {
          in_quotes = false;
          i = i + 1;
        }
      } else {
        current = current + c;
        i = i + 1;
      }
    } else {
      if c == "\"" { in_quotes = true; i = i + 1; }
      else if c == "," { push(fields, current); current = ""; i = i + 1; }
      else { current = current + c; i = i + 1; }
    }
  }
  
  if in_quotes { return null; }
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
    let best_len = 1;
    let best_count = 1;
    
    for len_try in 3 {
      let test_len = len_try + 1;
      if test_len > len(input) - i { continue; }
      let piece = slice_str(input, i, i + test_len);
      let count = count_repeats(input, i, piece);
      let saved = count * test_len - (test_len + 2 + len_str(count));
      if count * test_len >= 4 && saved > best_len * best_count - best_len {
        best_len = test_len;
        best_count = count;
      }
    }
    
    if best_count >= 2 && best_len * best_count >= 4 {
      let piece = slice_str(input, i, i + best_len);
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

fn slice_str(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}

fn count_repeats(s, start, piece) {
  let count = 0;
  let i = start;
  while i + len(piece) <= len(s) && slice_str(s, i, i + len(piece)) == piece {
    count = count + 1;
    i = i + len(piece);
  }
  return count;
}

fn len_str(n) {
  if n < 10 { return 1; }
  if n < 100 { return 2; }
  return 3;
}
```

### recipe
```
fn main(input) {
  let store = input["store"];
  let rules = input["rules"];
  let want = input["want"];
  let thing = want[0];
  let count = want[1];
  let runs = {};
  let missing = {};
  
  collect(thing, count, store, rules, runs, missing);
  
  return {"runs": runs, "missing": missing};
}

fn collect(thing, count, store, rules, runs, missing) {
  let have = 0;
  if store[thing] != null { have = store[thing]; }
  
  if have >= count { return; }
  
  let need = count - have;
  
  if rules[thing] == null {
    if missing[thing] == null { missing[thing] = 0; }
    missing[thing] = missing[thing] + need;
    return;
  }
  
  let rule = rules[thing];
  let makes = rule["makes"];
  let from = rule["from"];
  
  let times = need / makes;
  if need % makes > 0 { times = times + 1; }
  
  if runs[thing] == null { runs[thing] = 0; }
  runs[thing] = runs[thing] + times;
  
  let needed_items = [];
  for f in from { push(needed_items, f); }
  needed_items = sort_strings(needed_items);
  
  for item in needed_items {
    let needed = from[item] * times;
    collect(item, needed, store, rules, runs, missing);
  }
  
  store[thing] = store[thing] + makes * times - count;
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
fn main(input) {
  let pay = [];
  let total_minutes = 0;
  
  for shift in input {
    let start_str = shift[0];
    let end_str = shift[1];
    let start_mins = time_to_mins(start_str);
    let end_mins = time_to_mins(end_str);
    
    if end_mins <= start_mins { end_mins = end_mins + 24 * 60; }
    
    let total_mins = end_mins - start_mins;
    let break_mins = 0;
    if total_mins > 6 * 60 { break_mins = 30; }
    
    let paid_mins = total_mins - break_mins;
    let pay_shift = calc_pay(start_mins, end_mins, paid_mins, break_mins);
    
    push(pay, pay_shift);
    total_minutes = total_minutes + paid_mins;
  }
  
  let hours = total_minutes / 60;
  let mins = total_minutes % 60;
  let total_str = str(hours) + ":" + pad(mins, 2);
  
  return {"pay": pay, "total": total_str};
}

fn time_to_mins(s) {
  let h = int(slice_str(s, 0, 2));
  let m = int(slice_str(s, 3, 5));
  return h * 60 + m;
}

fn calc_pay(start, end, paid_mins, break_mins) {
  let rate = 1;
  let night_start = 22 * 60;
  let night_end = 6 * 60;
  let pay_total = 0;
  let mins_paid = 0;
  
  for min in paid_mins {
    let current_time = start + min + break_mins;
    if current_time >= 24 * 60 { current_time = current_time - 24 * 60; }
    
    let rate_now = 1;
    if current_time >= night_start || current_time < night_end { rate_now = 2; }
    
    if mins_paid < 480 {
      if mins_paid + 1 <= 480 { pay_total = pay_total + rate_now; }
    } else {
      pay_total = pay_total + rate_now + 1;
    }
    mins_paid = mins_paid + 1;
  }
  
  return pay_total;
}

fn slice_str(s, a, b) {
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