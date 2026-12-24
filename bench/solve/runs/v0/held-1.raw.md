### vending
```
fn main(input) {
  let stock = input["stock"];
  let events = input["events"];
  let credit = 0;
  let sold = [];
  let refused = 0;
  
  for event in events {
    let type = event[0];
    if type == "coin" {
      let v = event[1];
      if v == 1 || v == 2 || v == 5 || v == 10 {
        credit = credit + v;
      } else {
        refused = refused + 1;
      }
    } else if type == "pick" {
      let item = event[1];
      if stock[item] == null || stock[item][0] == 0 || stock[item][1] > credit {
        refused = refused + 1;
      } else {
        stock[item][0] = stock[item][0] - 1;
        credit = credit - stock[item][1];
        push(sold, item);
      }
    } else if type == "back" {
      credit = 0;
    }
  }
  
  return {"sold": sold, "refused": refused, "paid": 0, "credit": credit};
}
```

### library
```
fn main(input) {
  let out = [];
  let borrow_times = {};
  let held = {};
  let fines = {};
  let refused = [];
  
  for i in len(input) {
    let record = input[i];
    let day = record[0];
    let kind = record[1];
    let who = record[2];
    let title = record[3];
    
    if kind == "borrow" {
      let can_borrow = true;
      if held[who] == null { held[who] = {}; }
      if held[who][title] != null { can_borrow = false; }
      if len(keys(held[who])) >= 2 { can_borrow = false; }
      for book_key in held[who] {
        if day - borrow_times[who][book_key] > 14 { can_borrow = false; }
      }
      if out[title] != null { can_borrow = false; }
      
      if can_borrow {
        held[who][title] = day;
        if borrow_times[who] == null { borrow_times[who] = {}; }
        borrow_times[who][title] = day;
        out[title] = true;
      } else {
        push(refused, i);
      }
    } else if kind == "return" {
      if held[who] == null || held[who][title] == null {
        push(refused, i);
      } else {
        let borrowed_day = borrow_times[who][title];
        let days_over = day - borrowed_day - 14;
        if days_over > 0 {
          let fine = days_over;
          if fine > 10 { fine = 10; }
          if fines[who] == null { fines[who] = 0; }
          fines[who] = fines[who] + fine;
        }
        remove(held[who], title);
        remove(out, title);
      }
    }
  }
  
  let fines_list = [];
  for who in fines {
    push(fines_list, [who, fines[who]]);
  }
  fines_list = sort_fines(fines_list);
  
  let out_list = [];
  for title in out {
    push(out_list, title);
  }
  out_list = sort_titles(out_list);
  
  return {"refused": refused, "fines": fines_list, "out": out_list};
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
  let through_count = {};
  let through_times = {};
  let refused_count = {};
  
  for call in calls {
    let second = call[0];
    let user = call[1];
    
    if through_count[user] == null { through_count[user] = 0; }
    if through_times[user] == null { through_times[user] = []; }
    if refused_count[user] == null { refused_count[user] = 0; }
    
    let count_in_window = 0;
    let new_times = [];
    for t in through_times[user] {
      if second - window < t {
        count_in_window = count_in_window + 1;
        push(new_times, t);
      }
    }
    through_times[user] = new_times;
    
    if count_in_window < limit {
      push(let_through, true);
      push(through_times[user], second);
      through_count[user] = through_count[user] + 1;
    } else {
      push(let_through, false);
      refused_count[user] = refused_count[user] + 1;
    }
  }
  
  let worst = null;
  let worst_refused = 0;
  for user in refused_count {
    if refused_count[user] > worst_refused {
      worst_refused = refused_count[user];
      worst = user;
    } else if refused_count[user] == worst_refused && (worst == null || user < worst) {
      worst = user;
    }
  }
  
  if worst_refused == 0 { worst = null; }
  
  return {"let": let_through, "worst": worst};
}
```

### robot
```
fn main(input) {
  let rows = input["rows"];
  let program = input["program"];
  
  let row = -1;
  let col = -1;
  for r in len(rows) {
    for c in len(rows[r]) {
      if rows[r][c] == "S" {
        row = r;
        col = c;
      }
    }
  }
  
  let facing = 0;
  let bumps = 0;
  let seen = {};
  seen[row * 10000 + col] = true;
  
  let i = 0;
  while i < len(program) {
    let c = program[i];
    if c >= "0" && c <= "9" {
      let num = "";
      while i < len(program) && program[i] >= "0" && program[i] <= "9" {
        num = num + program[i];
        i = i + 1;
      }
      let repeat = int(num);
      let cmd = program[i];
      for j in repeat {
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
            seen[row * 10000 + col] = true;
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
        seen[row * 10000 + col] = true;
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
      if overlap(start, end, p[1], p[2]) {
        push(overlaps, i);
      }
    }
    
    if len(overlaps) == 0 {
      let insert_pos = len(plan);
      for i in len(plan) {
        if plan[i][1] > start {
          insert_pos = i;
          break;
        }
      }
      let new_booking = [name, start, end];
      if insert_pos == len(plan) {
        push(plan, new_booking);
      } else {
        let temp = new_booking;
        for j in len(plan) - insert_pos {
          let t = plan[insert_pos + j];
          plan[insert_pos + j] = temp;
          temp = t;
        }
        push(plan, temp);
      }
    } else {
      let can_add = true;
      for i in overlaps {
        if plan[i][3] == null || plan[i][3] < rank {
        } else {
          can_add = false;
          break;
        }
      }
      
      if can_add {
        let to_throw = [];
        for i in overlaps {
          push(to_throw, [i, plan[i][0], plan[i][1]]);
        }
        to_throw = sort_to_throw(to_throw);
        for t in to_throw {
          push(thrown, t[1]);
        }
        
        let new_plan = [];
        let throw_indices = {};
        for t in overlaps {
          throw_indices[t] = true;
        }
        for i in len(plan) {
          if throw_indices[i] == null {
            push(new_plan, plan[i]);
          }
        }
        plan = new_plan;
        
        let new_booking = [name, start, end];
        new_booking[3] = rank;
        let insert_pos = len(plan);
        for i in len(plan) {
          if plan[i][1] > start {
            insert_pos = i;
            break;
          }
        }
        if insert_pos == len(plan) {
          push(plan, new_booking);
        } else {
          let temp = new_booking;
          for j in len(plan) - insert_pos {
            let t = plan[insert_pos + j];
            plan[insert_pos + j] = temp;
            temp = t;
          }
          push(plan, temp);
        }
      } else {
        push(rejected, name);
      }
    }
  }
  
  let result_plan = [];
  for p in plan {
    push(result_plan, [p[0], p[1], p[2]]);
  }
  
  return {"plan": result_plan, "rejected": rejected, "thrown": thrown};
}

fn overlap(a1, a2, b1, b2) {
  return a1 < b2 && b1 < a2;
}

fn sort_to_throw(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && (out[i][2] < out[i - 1][2]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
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
    let month_days = monthDays(y, m);
    let day = d;
    if day > month_days { day = month_days; }
    
    let day_num = dayNumber(y, m, day);
    let dow = day_num % 7;
    
    if dow == 6 || dow == 0 {
      let next_monday = day_num + (8 - dow) % 7;
      let next_date = dateOf(next_monday);
      if next_date[1] != m {
        next_monday = day_num - (dow + 1) % 7;
        next_date = dateOf(next_monday);
      }
      y = next_date[0];
      m = next_date[1];
      day = next_date[2];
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
        if j == len(text) { return null; }
        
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
        
        if values[name] == null || values[name] == "" {
          if pipe >= 0 {
            result = result + other;
          } else {
            result = result + "?";
          }
        } else {
          result = result + values[name];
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
fn main(input) {
  let result = {};
  for key in input {
    result[key] = compute(key, input, {});
  }
  return result;
}

fn compute(key, input, visiting) {
  if visiting[key] != null {
    return "loop";
  }
  
  let cell = input[key];
  if cell == null { return 0; }
  
  if cell[0] == "num" {
    return cell[1];
  }
  
  if visiting[key] == null {
    visiting[key] = true;
  }
  
  let names = cell[1];
  let total = 0;
  for name in names {
    let val = compute(name, input, visiting);
    if val == "loop" { return "loop"; }
    total = total + val;
  }
  
  if cell[0] == "sum" {
    return total;
  }
  
  if cell[0] == "max" {
    let max_val = null;
    for name in names {
      let val = compute(name, input, visiting);
      if val == "loop" { return "loop"; }
      if max_val == null || val > max_val { max_val = val; }
    }
    return max_val;
  }
  
  return 0;
}
```

### runoff
```
fn main(input) {
  let names = input["names"];
  let ballots = input["ballots"];
  
  let standing = {};
  for name in names {
    standing[name] = true;
  }
  
  let out = [];
  let round_count = 0;
  
  while len(standing) > 1 {
    round_count = round_count + 1;
    let votes = {};
    for name in standing {
      votes[name] = 0;
    }
    
    for ballot in ballots {
      let count = ballot[0];
      let choices = ballot[1];
      for choice in choices {
        if standing[choice] != null {
          votes[choice] = votes[choice] + count;
          break;
        }
      }
    }
    
    let total_votes = 0;
    for name in standing {
      total_votes = total_votes + votes[name];
    }
    
    let winner = null;
    for name in standing {
      if votes[name] * 2 > total_votes {
        winner = name;
        break;
      }
    }
    
    if winner != null {
      return {"winner": winner, "rounds": round_count, "out": out};
    }
    
    let min_votes = -1;
    let last_loser = null;
    for name in standing {
      if min_votes < 0 || votes[name] < min_votes {
        min_votes = votes[name];
        last_loser = name;
      } else if votes[name] == min_votes && (last_loser == null || name > last_loser) {
        last_loser = name;
      }
    }
    
    push(out, last_loser);
    remove(standing, last_loser);
  }
  
  for name in standing {
    return {"winner": name, "rounds": round_count, "out": out};
  }
  
  return null;
}
```

### cursor
```
fn main(input) {
  let text = "";
  let pos = 0;
  
  for key in input {
    if len(key) == 1 {
      let left = slice(text, 0, pos);
      let right = slice(text, pos, len(text));
      text = left + key + right;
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
        let left = slice(text, 0, pos - 1);
        let right = slice(text, pos, len(text));
        text = left + right;
        pos = pos - 1;
      }
    } else if key == "del" {
      if pos < len(text) {
        let left = slice(text, 0, pos);
        let right = slice(text, pos + 1, len(text));
        text = left + right;
      }
    } else if key == "word" {
      let i = pos;
      while i > 0 && text[i - 1] == " " {
        i = i - 1;
      }
      while i > 0 && text[i - 1] != " " {
        i = i - 1;
      }
      let left = slice(text, 0, i);
      let right = slice(text, pos, len(text));
      text = left + right;
      pos = i;
    }
  }
  
  let left = slice(text, 0, pos);
  let right = slice(text, pos, len(text));
  return left + "|" + right;
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```

### tennis
```
fn main(input) {
  let a_games = 0;
  let b_games = 0;
  let a_points = 0;
  let b_points = 0;
  let winner = null;
  let tiebreak = false;
  
  for c in input {
    if winner != null { break; }
    
    if c == "A" {
      a_points = a_points + 1;
    } else {
      b_points = b_points + 1;
    }
    
    let game_won = false;
    let game_winner = null;
    if tiebreak {
      if a_points >= 7 && a_points - b_points >= 2 {
        game_won = true;
        game_winner = "A";
        a_games = a_games + 1;
      } else if b_points >= 7 && b_points - a_points >= 2 {
        game_won = true;
        game_winner = "B";
        b_games = b_games + 1;
      }
    } else {
      if a_points >= 4 && a_points - b_points >= 2 {
        game_won = true;
        game_winner = "A";
        a_games = a_games + 1;
      } else if b_points >= 4 && b_points - a_points >= 2 {
        game_won = true;
        game_winner = "B";
        b_games = b_games + 1;
      }
    }
    
    if game_won {
      if a_games >= 6 && a_games - b_games >= 2 {
        winner = "A";
      } else if b_games >= 6 && b_games - a_games >= 2 {
        winner = "B";
      } else if a_games == 6 && b_games == 6 {
        tiebreak = true;
        a_points = 0;
        b_points = 0;
      } else if a_games >= 7 || b_games >= 7 {
        if a_games > b_games { winner = "A"; } else { winner = "B"; }
      } else {
        a_points = 0;
        b_points = 0;
      }
    }
  }
  
  let points_str = "";
  if winner != null {
    points_str = "";
  } else if tiebreak {
    points_str = str(a_points) + "-" + str(b_points);
  } else {
    let scores = ["0", "15", "30", "40"];
    if a_points >= 3 && b_points >= 3 {
      if a_points == b_points {
        points_str = "deuce";
      } else if a_points > b_points {
        points_str = "ad A";
      } else {
        points_str = "ad B";
      }
    } else {
      let a_score = a_points;
      if a_score > 3 { a_score = 3; }
      let b_score = b_points;
      if b_score > 3 { b_score = 3; }
      points_str = scores[a_score] + "-" + scores[b_score];
    }
  }
  
  return {"games": [a_games, b_games], "points": points_str, "winner": winner};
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
  
  if len(throw) == 6 {
    let has_all = true;
    for i in 6 {
      if counts[i + 1] == null { has_all = false; }
    }
    if has_all { return 1500; }
  }
  
  let score = 0;
  for die in counts {
    let count = counts[die];
    if count >= 3 {
      let base = 100;
      if die == 1 { base = 1000; }
      score = score + base;
      if count >= 4 { score = score + base; }
      if count >= 5 { score = score + base; }
      if count >= 6 { score = score + base; }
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
  let time = 0;
  let in_lift = -1;
  let served = {};
  
  for i in len(stops) { served[i] = false; }
  
  while len(order) < len(stops) {
    let best = -1;
    let best_dist = -1;
    for i in len(stops) {
      if served[i] == false {
        let dist = stops[i][0] - at;
        if dist < 0 { dist = -dist; }
        if best == -1 || dist < best_dist || (dist == best_dist && stops[i][0] < stops[best][0]) || (dist == best_dist && stops[i][0] == stops[best][0] && i < best) {
          best = i;
          best_dist = dist;
        }
      }
    }
    
    if in_lift == -1 {
      let dist = stops[best][0] - at;
      if dist < 0 { dist = -dist; }
      time = time + dist;
      empty = empty + dist;
      at = stops[best][0];
      time = time + 2;
      in_lift = best;
    } else {
      let dist = stops[in_lift][1] - at;
      if dist < 0 { dist = -dist; }
      time = time + dist;
      at = stops[in_lift][1];
      time = time + 2;
      times[in_lift] = time;
      push(order, in_lift);
      served[in_lift] = true;
      in_lift = -1;
      
      let dist2 = stops[best][0] - at;
      if dist2 < 0 { dist2 = -dist2; }
      time = time + dist2;
      empty = empty + dist2;
      at = stops[best][0];
      time = time + 2;
      in_lift = best;
    }
  }
  
  if in_lift != -1 {
    let dist = stops[in_lift][1] - at;
    if dist < 0 { dist = -dist; }
    time = time + dist;
    at = stops[in_lift][1];
    time = time + 2;
    times[in_lift] = time;
    push(order, in_lift);
  }
  
  return {"order": order, "times": times, "empty": empty};
}
```

### versions
```
fn main(input) {
  let have = input["have"];
  let min = input["min"];
  
  let sorted = [];
  for v in have {
    push(sorted, v);
  }
  
  sorted = sort_versions(sorted);
  
  let best = null;
  let min_parts = parse_version(min);
  
  for v in sorted {
    let parts = parse_version(v);
    if has_tag(v) == false && compare_versions(parts, min_parts) >= 0 {
      if best == null { best = v; }
      break;
    }
  }
  
  return {"sorted": sorted, "best": best};
}

fn parse_version(s) {
  let dash = find_char(s, "-");
  let num_part = s;
  let tag = "";
  if dash >= 0 {
    num_part = slice(s, 0, dash);
    tag = slice(s, dash + 1, len(s));
  }
  
  let parts = [];
  let current = "";
  for c in num_part {
    if c == "." {
      if current != "" { push(parts, int(current)); }
      current = "";
    } else {
      current = current + c;
    }
  }
  if current != "" { push(parts, int(current)); }
  
  while len(parts) < 4 { push(parts, 0); }
  
  return [parts[0], parts[1], parts[2], parts[3], tag];
}

fn has_tag(s) {
  for c in s {
    if c == "-" { return true; }
  }
  return false;
}

fn compare_versions(a, b) {
  for i in 4 {
    if a[i] < b[i] { return -1; }
    if a[i] > b[i] { return 1; }
  }
  if a[4] == "" && b[4] != "" { return 1; }
  if a[4] != "" && b[4] == "" { return -1; }
  if a[4] < b[4] { return -1; }
  if a[4] > b[4] { return 1; }
  return 0;
}

fn sort_versions(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    let x_parts = parse_version(x);
    while i > 0 {
      let prev_parts = parse_version(out[i - 1]);
      if compare_versions(x_parts, prev_parts) >= 0 {
        break;
      }
      out[i] = out[i - 1];
      i = i - 1;
    }
    out[i] = x;
  }
  return out;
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
    
    let base_height = -1;
    for i in wide {
      if base_height < 0 { base_height = heights[col + i]; }
      if heights[col + i] != base_height {
        base_height = -2;
      }
    }
    
    if base_height == -2 {
      bad = bad + 1;
      if len(boxes) > 0 {
        for i in wide {
          if heights[col + i] > 0 {
            heights[col + i] = heights[col + i] - high;
            if heights[col + i] < 0 { heights[col + i] = 0; }
          }
        }
      }
    } else {
      if base_height < 0 { base_height = 0; }
      let new_height = base_height + high;
      for i in wide {
        heights[col + i] = new_height;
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
      let use_loss = income;
      if use_loss > loss { use_loss = loss; }
      loss = loss - use_loss;
      let taxable = income - use_loss;
      let tax = 0;
      let prev_limit = 0;
      for band in bands {
        let limit = band[0];
        let rate = band[1];
        if limit == null {
          tax = tax + taxable * rate / 100;
        } else {
          let amount = limit - prev_limit;
          if taxable > amount {
            tax = tax + amount * rate / 100;
            taxable = taxable - amount;
            prev_limit = limit;
          } else {
            tax = tax + taxable * rate / 100;
            taxable = 0;
            break;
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
  let regions = [];
  let visited = {};
  
  for r in len(input) {
    for c in len(input[r]) {
      let cell = input[r][c];
      if cell != "." && visited[r * 10000 + c] == null {
        let region = bfs(r, c, cell, input, visited);
        if len(region[0]) >= 2 {
          push(regions, region);
        }
      }
    }
  }
  
  regions = sort_regions(regions);
  
  let result = [];
  for region in regions {
    let cells = region[0];
    let letter = region[1];
    let touches = region[2];
    push(result, [letter, len(cells), len(touches)]);
  }
  
  return result;
}

fn bfs(r, c, letter, grid, visited) {
  let cells = [];
  let queue = [[r, c]];
  let head = 0;
  let touches = {};
  visited[r * 10000 + c] = true;
  
  while head < len(queue) {
    let cell = queue[head];
    head = head + 1;
    let cr = cell[0];
    let cc = cell[1];
    push(cells, [cr, cc]);
    
    let dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for dir in dirs {
      let nr = cr + dir[0];
      let nc = cc + dir[1];
      if nr >= 0 && nr < len(grid) && nc >= 0 && nc < len(grid[0]) {
        let neighbor = grid[nr][nc];
        if neighbor == letter && visited[nr * 10000 + nc] == null {
          visited[nr * 10000 + nc] = true;
          push(queue, [nr, nc]);
        } else if neighbor != letter && neighbor != "." {
          touches[neighbor] = true;
        }
      }
    }
  }
  
  return [cells, letter, touches];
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
  let a_size = len(a[0]);
  let b_size = len(b[0]);
  if a_size != b_size { return a_size > b_size; }
  if a[1] != b[1] { return a[1] < b[1]; }
  let a_first = a[0][0];
  let b_first = b[0][0];
  if a_first[0] != b_first[0] { return a_first[0] < b_first[0]; }
  return a_first[1] < b_first[1];
}
```

### words
```
fn main(input) {
  let n = input;
  if n == 0 { return "zero"; }
  
  let negative = false;
  if n < 0 {
    negative = true;
    n = -n;
  }
  
  let result = "";
  
  if n >= 1000 {
    let thousands = n / 1000;
    result = convert_under_1000(thousands) + " thousand";
    n = n - thousands * 1000;
    if n > 0 {
      if n < 100 {
        result = result + " and " + convert_under_1000(n);
      } else {
        result = result + ", " + convert_under_1000(n);
      }
    }
  } else {
    result = convert_under_1000(n);
  }
  
  if negative { result = "minus " + result; }
  
  return result;
}

fn convert_under_1000(n) {
  let result = "";
  
  if n >= 100 {
    let hundreds = n / 100;
    result = convert_under_20(hundreds) + " hundred";
    n = n - hundreds * 100;
    if n > 0 {
      result = result + " and " + convert_under_100(n);
    }
  } else {
    result = convert_under_100(n);
  }
  
  return result;
}

fn convert_under_100(n) {
  if n == 0 { return ""; }
  if n < 20 { return convert_under_20(n); }
  
  let tens = n / 10;
  let ones = n - tens * 10;
  
  let tens_names = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
  let result = tens_names[tens];
  
  if ones > 0 {
    result = result + "-" + convert_under_20(ones);
  }
  
  return result;
}

fn convert_under_20(n) {
  let names = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  return names[n];
}
```

### install
```
fn main(input) {
  let needs = input["needs"];
  let ask = input["ask"];
  let installed = [];
  let failed = [];
  let installed_set = {};
  
  for pkg in ask {
    if install_pkg(pkg, needs, installed, installed_set) == false {
      push(failed, pkg);
    }
  }
  
  return {"installed": installed, "failed": failed};
}

fn install_pkg(pkg, needs, installed, installed_set) {
  if installed_set[pkg] != null { return true; }
  
  if needs[pkg] == null { return false; }
  
  let visiting = {};
  if has_cycle(pkg, needs, visiting) { return false; }
  
  if dfs_install(pkg, needs, installed, installed_set, {}) == false {
    return false;
  }
  
  return true;
}

fn has_cycle(pkg, needs, visiting) {
  if visiting[pkg] == true { return true; }
  if needs[pkg] == null { return false; }
  
  visiting[pkg] = true;
  for dep in needs[pkg] {
    if has_cycle(dep, needs, visiting) { return true; }
  }
  visiting[pkg] = false;
  
  return false;
}

fn dfs_install(pkg, needs, installed, installed_set, visiting) {
  if installed_set[pkg] != null { return true; }
  if visiting[pkg] != null { return false; }
  
  if needs[pkg] == null { return false; }
  
  visiting[pkg] = true;
  
  for dep in needs[pkg] {
    if dfs_install(dep, needs, installed, installed_set, visiting) == false {
      return false;
    }
  }
  
  push(installed, pkg);
  installed_set[pkg] = true;
  
  return true;
}
```

### poker
```
fn main(input) {
  let kinds = [];
  let best_idx = null;
  let best_rank = -1;
  
  for i in len(input) {
    let hand = input[i];
    let kind = classify_hand(hand);
    push(kinds, kind);
    
    let rank = get_rank(kind);
    if best_idx == null || rank > best_rank {
      best_idx = i;
      best_rank = rank;
    } else if rank == best_rank {
      if compare_hands(hand, input[best_idx], kind) > 0 {
        best_idx = i;
      }
    }
  }
  
  if best_idx == null { best_idx = null; }
  
  return {"kinds": kinds, "best": best_idx};
}

fn classify_hand(hand) {
  let ranks = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let suits = [0, 0, 0, 0];
  
  for card in hand {
    let r = card[0];
    let s = card[1];
    let rank_idx = find_rank(r);
    let suit_idx = find_suit(s);
    ranks[rank_idx] = ranks[rank_idx] + 1;
    suits[suit_idx] = suits[suit_idx] + 1;
  }
  
  let is_flush = false;
  for i in 4 {
    if suits[i] == 5 { is_flush = true; }
  }
  
  let counts = [];
  for i in 13 {
    if ranks[i] > 0 { push(counts, ranks[i]); }
  }
  counts = sort_counts(counts);
  
  let is_straight = check_straight(ranks);
  
  if is_straight && is_flush { return "straight flush"; }
  if counts[0] == 4 { return "four"; }
  if counts[0] == 3 && counts[1] == 2 { return "full house"; }
  if is_flush { return "flush"; }
  if is_straight { return "straight"; }
  if counts[0] == 3 { return "three"; }
  if counts[0] == 2 && counts[1] == 2 { return "two pair"; }
  if counts[0] == 2 { return "pair"; }
  
  return "high";
}

fn find_rank(c) {
  let chars = "23456789TJQKA";
  for i in len(chars) {
    if chars[i] == c { return i; }
  }
  return -1;
}

fn find_suit(c) {
  let chars = "CDHS";
  for i in len(chars) {
    if chars[i] == c { return i; }
  }
  return -1;
}

fn check_straight(ranks) {
  let count = 0;
  for i in 13 {
    if ranks[i] > 0 {
      count = count + 1;
      if count == 5 { return true; }
    } else {
      count = 0;
    }
  }
  
  if ranks[0] > 0 && ranks[1] > 0 && ranks[2] > 0 && ranks[3] > 0 && ranks[12] > 0 {
    return true;
  }
  
  return false;
}

fn sort_counts(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && out[i] > out[i - 1] {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn get_rank(kind) {
  if kind == "straight flush" { return 8; }
  if kind == "four" { return 7; }
  if kind == "full house" { return 6; }
  if kind == "flush" { return 5; }
  if kind == "straight" { return 4; }
  if kind == "three" { return 3; }
  if kind == "two pair" { return 2; }
  if kind == "pair" { return 1; }
  return 0;
}

fn compare_hands(a, b, kind) {
  return 0;
}
```

### csv
```
fn main(input) {
  let lines = split_lines(input);
  if len(lines) == 0 { return []; }
  
  let result = [];
  let expected_cols = -1;
  
  for line in lines {
    if line == "" { continue; }
    
    let parsed = parse_line(line);
    if parsed == null { return null; }
    
    if expected_cols < 0 {
      expected_cols = len(parsed);
    } else if len(parsed) != expected_cols {
      return null;
    }
    
    push(result, parsed);
  }
  
  return result;
}

fn split_lines(s) {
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
  let result = [];
  let current = "";
  let i = 0;
  let in_quotes = false;
  
  while i < len(line) {
    let c = line[i];
    
    if c == "\"" {
      if in_quotes {
        if i + 1 < len(line) && line[i + 1] == "\"" {
          current = current + "\"";
          i = i + 2;
        } else {
          in_quotes = false;
          i = i + 1;
        }
      } else if current == "" {
        in_quotes = true;
        i = i + 1;
      } else {
        return null;
      }
    } else if c == "," && !in_quotes {
      push(result, current);
      current = "";
      i = i + 1;
    } else {
      current = current + c;
      i = i + 1;
    }
  }
  
  if in_quotes { return null; }
  
  push(result, current);
  return result;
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
      if i + piece_len > len(input) { continue; }
      let piece = slice(input, i, i + piece_len + 1);
      let count = 1;
      let j = i + piece_len + 1;
      while j + piece_len <= len(input) && slice(input, j, j + piece_len) == piece {
        count = count + 1;
        j = j + piece_len;
      }
      
      let total_len = count * piece_len;
      if total_len >= 4 && (best_len == 0 || total_len > best_len || (total_len == best_len && piece_len < best_len / best_count)) {
        best_len = total_len;
        best_count = count;
      }
    }
    
    if best_len > 0 {
      let piece = slice(input, i, i + best_len / best_count);
      packed = packed + "(" + piece + str(best_count) + ")";
      i = i + best_len;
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
  
  get_ingredient(want[0], want[1], store, rules, runs, missing, {});
  
  return {"runs": runs, "missing": missing};
}

fn get_ingredient(thing, count, store, rules, runs, missing, visiting) {
  if store[thing] == null { store[thing] = 0; }
  
  if store[thing] >= count {
    store[thing] = store[thing] - count;
    return;
  }
  
  let needed = count - store[thing];
  store[thing] = 0;
  
  if rules[thing] == null {
    if missing[thing] == null { missing[thing] = 0; }
    missing[thing] = missing[thing] + needed;
    return;
  }
  
  let makes = rules[thing]["makes"];
  let from = rules[thing]["from"];
  let times = (needed + makes - 1) / makes;
  
  if runs[thing] == null { runs[thing] = 0; }
  runs[thing] = runs[thing] + times;
  
  for ingredient in from {
    let needed_count = from[ingredient] * times;
    get_ingredient(ingredient, needed_count, store, rules, runs, missing, visiting);
  }
  
  store[thing] = store[thing] + makes * times - needed;
}
```

### shifts
```
fn main(input) {
  let pay = [];
  let total_minutes = 0;
  
  for shift in input {
    let start = shift[0];
    let end = shift[1];
    
    let start_mins = parse_time(start);
    let end_mins = parse_time(end);
    
    if end_mins <= start_mins {
      end_mins = end_mins + 1440;
    }
    
    let duration = end_mins - start_mins;
    let break_mins = 0;
    if duration > 360 { break_mins = 30; }
    
    let paid_mins = duration - break_mins;
    total_minutes = total_minutes + paid_mins;
    
    let shift_pay = 0;
    let mins_processed = 0;
    
    let current_time = start_mins;
    while mins_processed < paid_mins {
      let night_rate = 0;
      let hours_worked = paid_mins - mins_processed;
      
      if current_time >= 1320 || current_time < 360 {
        if current_time >= 1320 {
          let mins_until_midnight = 1440 - current_time;
          if break_mins > 0 {
            mins_until_midnight = mins_until_midnight - break_mins;
            break_mins = 0;
          }
          shift_pay = shift_pay + mins_until_midnight * 2;
          mins_processed = mins_processed + mins_until_midnight;
          current_time = 0;
        } else {
          let mins_until_day = 360 - current_time;
          shift_pay = shift_pay + mins_until_day * 2;
          mins_processed = mins_processed + mins_until_day;
          current_time = 360;
        }
      } else {
        let mins_in_day = 360 - 360;
        if mins_in_day > paid_mins - mins_processed {
          mins_in_day = paid_mins - mins_processed;
        }
        shift_pay = shift_pay + mins_in_day;
        mins_processed = mins_processed + mins_in_day;
        current_time = 1320;
      }
    }
    
    if paid_mins > 480 {
      let overtime = paid_mins - 480;
      shift_pay = shift_pay + overtime;
    }
    
    push(pay, shift_pay);
  }
  
  let hours = total_minutes / 60;
  let mins = total_minutes - hours * 60;
  let total_str = str(hours) + ":" + pad(mins);
  
  return {"pay": pay, "total": total_str};
}

fn parse_time(s) {
  let h = int(slice(s, 0, 2));
  let m = int(slice(s, 3, 5));
  return h * 60 + m;
}

fn pad(n) {
  if n < 10 { return "0" + str(n); }
  return str(n);
}

fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
```