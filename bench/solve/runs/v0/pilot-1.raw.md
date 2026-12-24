### account
```
fn main(input) {
  let balance = 0;
  let failed = 0;
  let locked = false;
  for transaction in input {
    if locked { break; }
    let kind = transaction[0];
    let amount = transaction[1];
    if kind == "in" {
      balance = balance + amount;
      failed = 0;
    } else if kind == "out" {
      if amount <= balance {
        balance = balance - amount;
        failed = 0;
      } else {
        failed = failed + 1;
        if failed == 3 {
          locked = true;
        }
      }
    }
  }
  return {"balance": balance, "failed": failed, "locked": locked};
}
```

### lots
```
fn main(input) {
  let lots = [];
  let profit = 0;
  for trade in input {
    let side = trade[0];
    let quantity = trade[1];
    let price = trade[2];
    if side == "buy" {
      push(lots, [quantity, price]);
    } else if side == "sell" {
      let total_held = 0;
      for lot in lots {
        total_held = total_held + lot[0];
      }
      if quantity <= total_held {
        let remaining = quantity;
        let i = 0;
        while remaining > 0 && i < len(lots) {
          let lot_qty = lots[i][0];
          let lot_price = lots[i][1];
          if lot_qty <= remaining {
            profit = profit + lot_qty * (price - lot_price);
            remaining = remaining - lot_qty;
            remove(lots, i);
          } else {
            profit = profit + remaining * (price - lot_price);
            lots[i][0] = lot_qty - remaining;
            remaining = 0;
            i = i + 1;
          }
        }
      }
    }
  }
  return {"profit": profit, "lots": lots};
}
```

### sum
```
fn main(input) {
  let tokens = [];
  let current = "";
  for c in input {
    if c == " " {
      if current != "" {
        push(tokens, current);
        current = "";
      }
    } else if c == "+" || c == "-" || c == "*" || c == "/" {
      if current != "" {
        push(tokens, current);
        current = "";
      }
      push(tokens, c);
    } else {
      current = current + c;
    }
  }
  if current != "" {
    push(tokens, current);
  }
  let mul_div = [];
  let i = 0;
  while i < len(tokens) {
    let token = tokens[i];
    if token == "*" || token == "/" {
      let left = remove(mul_div, len(mul_div) - 1);
      let op = token;
      i = i + 1;
      let right = int(tokens[i]);
      if op == "*" {
        push(mul_div, left * right);
      } else {
        if right == 0 {
          return null;
        }
        push(mul_div, left / right);
      }
    } else {
      push(mul_div, int(token));
    }
    i = i + 1;
  }
  let result = mul_div[0];
  let i = 1;
  while i < len(mul_div) {
    let op = tokens[1 + i * 2 - 1];
    if op == "+" {
      result = result + mul_div[i];
    } else if op == "-" {
      result = result - mul_div[i];
    }
    i = i + 1;
  }
  let result = 0;
  let i = 0;
  while i < len(mul_div) {
    if i == 0 {
      result = mul_div[i];
    } else {
      let op_idx = i * 2 - 1;
      if op_idx < len(tokens) {
        let op = tokens[op_idx];
        if op == "+" {
          result = result + mul_div[i];
        } else if op == "-" {
          result = result - mul_div[i];
        }
      }
    }
    i = i + 1;
  }
  return result;
}
```

### sessions
```
fn main(input) {
  let sessions = [];
  let current_session = [];
  for reading in input {
    if len(current_session) == 0 {
      push(current_session, reading);
    } else {
      let last_time = current_session[len(current_session) - 1][0];
      if reading[0] - last_time > 10 {
        if len(current_session) >= 3 {
          push(sessions, current_session);
        }
        current_session = [];
        push(current_session, reading);
      } else {
        push(current_session, reading);
      }
    }
  }
  if len(current_session) >= 3 {
    push(sessions, current_session);
  }
  let result = [];
  for session in sessions {
    let first_time = session[0][0];
    let last_time = session[len(session) - 1][0];
    let max_val = session[0][1];
    let max_count = 1;
    let i = 1;
    while i < len(session) {
      if session[i][1] > max_val {
        max_val = session[i][1];
        max_count = 1;
      } else if session[i][1] == max_val {
        max_count = max_count + 1;
      }
      i = i + 1;
    }
    push(result, [first_time, last_time, max_val, max_count]);
  }
  return result;
}
```

### later
```
fn main(input) {
  let date = input["date"];
  let days = input["days"];
  let y = date[0];
  let m = date[1];
  let d = date[2];
  let total_days = 0;
  for k in y - 1 {
    if leap(k + 1) {
      total_days = total_days + 366;
    } else {
      total_days = total_days + 365;
    }
  }
  for k in m - 1 {
    total_days = total_days + monthDays(y, k + 1);
  }
  total_days = total_days + d;
  total_days = total_days + days;
  let result = dateOf(total_days);
  return result;
}
fn leap(y) {
  return y % 4 == 0 && y % 100 != 0 || y % 400 == 0;
}
fn monthDays(y, m) {
  if m == 2 && leap(y) {
    return 29;
  }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
fn dayNumber(y, m, d) {
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 {
    n = n + monthDays(y, k + 1);
  }
  return n;
}
fn dateOf(n) {
  let y = n / 366 + 1;
  while dayNumber(y + 1, 1, 1) <= n {
    y = y + 1;
  }
  n = n - dayNumber(y, 1, 1) + 1;
  let m = 1;
  while n > monthDays(y, m) {
    n = n - monthDays(y, m);
    m = m + 1;
  }
  return [y, m, n];
}
```

### wrap
```
fn main(input) {
  let text = input["text"];
  let width = input["width"];
  let words = split(text, " ");
  let clean_words = [];
  for w in words {
    if w != "" {
      push(clean_words, w);
    }
  }
  if len(clean_words) == 0 {
    return [];
  }
  let lines = [];
  let current_line = "";
  for word in clean_words {
    if len(word) <= width {
      if current_line == "" {
        current_line = word;
      } else if len(current_line) + 1 + len(word) <= width {
        current_line = current_line + " " + word;
      } else {
        push(lines, current_line);
        current_line = word;
      }
    } else {
      let pos = 0;
      while pos < len(word) {
        let chunk_len = width;
        if pos + chunk_len > len(word) {
          chunk_len = len(word) - pos;
        }
        let chunk = slice(word, pos, pos + chunk_len);
        if current_line == "" {
          current_line = chunk;
        } else if len(current_line) + 1 + len(chunk) <= width {
          current_line = current_line + " " + chunk;
        } else {
          push(lines, current_line);
          current_line = chunk;
        }
        pos = pos + chunk_len;
      }
    }
  }
  if current_line != "" {
    push(lines, current_line);
  }
  return lines;
}
fn split(s, sep) {
  let out = [];
  let cur = "";
  for c in s {
    if c == sep {
      push(out, cur);
      cur = "";
    } else {
      cur = cur + c;
    }
  }
  push(out, cur);
  return out;
}
fn slice(s, a, b) {
  let out = "";
  for k in b - a {
    out = out + s[a + k];
  }
  return out;
}
```

### machine
```
fn main(input) {
  let stack = [];
  let i = 0;
  while i < len(input) {
    let instr = input[i];
    if instr == "add" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a + b);
    } else if instr == "sub" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a - b);
    } else if instr == "mul" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a * b);
    } else if instr == "dup" {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      push(stack, stack[len(stack) - 1]);
    } else if instr == "swap" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let a = stack[len(stack) - 1];
      let b = stack[len(stack) - 2];
      stack[len(stack) - 1] = b;
      stack[len(stack) - 2] = a;
    } else if instr == "drop" {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      remove(stack, len(stack) - 1);
    } else if instr[0] != "skip" {
      push(stack, instr);
    } else {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      let cond = remove(stack, len(stack) - 1);
      if cond == 0 {
        i = i + instr[1];
      }
    }
    i = i + 1;
  }
  return {"stack": stack, "failed": null};
}
```

### routes
```
fn main(input) {
  let roads = input["roads"];
  let from = input["from"];
  let to = input["to"];
  if from == to {
    return {"cost": 0, "roads": 0};
  }
  let graph = {};
  for road in roads {
    let a = road[0];
    let b = road[1];
    let cost = road[2];
    if graph[a] == null {
      graph[a] = [];
    }
    if graph[b] == null {
      graph[b] = [];
    }
    push(graph[a], [b, cost]);
    push(graph[b], [a, cost]);
  }
  if graph[from] == null {
    return null;
  }
  let dist = {};
  let count = {};
  dist[from] = 0;
  count[from] = 0;
  let queue = [[from, 0, 0]];
  let head = 0;
  let best_cost = null;
  let best_roads = null;
  while head < len(queue) {
    let node = queue[head];
    let curr = node[0];
    let curr_cost = node[1];
    let curr_roads = node[2];
    head = head + 1;
    if curr == to {
      if best_cost == null || curr_cost < best_cost || curr_cost == best_cost && curr_roads < best_roads {
        best_cost = curr_cost;
        best_roads = curr_roads;
      }
      continue;
    }
    if graph[curr] == null {
      continue;
    }
    for edge in graph[curr] {
      let next = edge[0];
      let edge_cost = edge[1];
      let new_cost = curr_cost + edge_cost;
      let new_roads = curr_roads + 1;
      if dist[next] == null || new_cost < dist[next] || new_cost == dist[next] && new_roads < count[next] {
        dist[next] = new_cost;
        count[next] = new_roads;
        push(queue, [next, new_cost, new_roads]);
      }
    }
  }
  if best_cost == null {
    return null;
  }
  return {"cost": best_cost, "roads": best_roads};
}
```

### order
```
fn main(input) {
  let all_jobs = keys(input);
  let needs = {};
  for job in all_jobs {
    needs[job] = len(input[job]);
  }
  for job in all_jobs {
    for dep in input[job] {
      if input[dep] == null {
        return null;
      }
    }
  }
  let result = [];
  let done_count = 0;
  while done_count < len(all_jobs) {
    let next_job = null;
    for job in all_jobs {
      if needs[job] == 0 {
        if next_job == null || job < next_job {
          next_job = job;
        }
      }
    }
    if next_job == null {
      return null;
    }
    push(result, next_job);
    needs[next_job] = -1;
    done_count = done_count + 1;
    for job in all_jobs {
      if input[job] != null {
        for dep in input[job] {
          if dep == next_job && needs[job] >= 0 {
            needs[job] = needs[job] - 1;
          }
        }
      }
    }
  }
  return result;
}
fn keys(map) {
  let result = [];
  for k in map {
    push(result, k);
  }
  return result;
}
```

### cache
```
fn main(input) {
  let room = input["room"];
  let steps = input["steps"];
  let store = {};
  let expires = {};
  let last_access = {};
  let time_counter = 0;
  let result = [];
  for step in steps {
    let t = step[0];
    let op = step[1];
    time_counter = time_counter + 1;
    let expired_keys = [];
    for k in store {
      if expires[k] <= t {
        push(expired_keys, k);
      }
    }
    for k in expired_keys {
      remove(store, k);
      remove(expires, k);
      remove(last_access, k);
    }
    if op == "get" {
      let key = step[2];
      if store[key] == null {
        push(result, null);
      } else {
        push(result, store[key]);
        last_access[key] = time_counter;
      }
    } else if op == "set" {
      let key = step[2];
      let value = step[3];
      let life = step[4];
      if store[key] != null {
        store[key] = value;
        expires[key] = t + life;
        last_access[key] = time_counter;
      } else {
        if len(store) >= room {
          let oldest_key = null;
          let oldest_time = null;
          for k in store {
            if oldest_time == null || last_access[k] < oldest_time {
              oldest_time = last_access[k];
              oldest_key = k;
            }
          }
          remove(store, oldest_key);
          remove(expires, oldest_key);
          remove(last_access, oldest_key);
        }
        store[key] = value;
        expires[key] = t + life;
        last_access[key] = time_counter;
      }
    }
  }
  return result;
}
```

### league
```
fn main(input) {
  let teams = {};
  for game in input {
    let team1 = game[0];
    let team2 = game[1];
    let goals1 = game[2];
    let goals2 = game[3];
    if teams[team1] == null {
      teams[team1] = {"points": 0, "scored": 0, "conceded": 0};
    }
    if teams[team2] == null {
      teams[team2] = {"points": 0, "scored": 0, "conceded": 0};
    }
    teams[team1]["scored"] = teams[team1]["scored"] + goals1;
    teams[team1]["conceded"] = teams[team1]["conceded"] + goals2;
    teams[team2]["scored"] = teams[team2]["scored"] + goals2;
    teams[team2]["conceded"] = teams[team2]["conceded"] + goals1;
    if goals1 > goals2 {
      teams[team1]["points"] = teams[team1]["points"] + 3;
    } else if goals2 > goals1 {
      teams[team2]["points"] = teams[team2]["points"] + 3;
    } else {
      teams[team1]["points"] = teams[team1]["points"] + 1;
      teams[team2]["points"] = teams[team2]["points"] + 1;
    }
  }
  let team_list = [];
  for name in teams {
    push(team_list, [name, teams[name]]);
  }
  let sorted = sort(team_list);
  let result = [];
  let place = 1;
  let i = 0;
  while i < len(sorted) {
    let name = sorted[i][0];
    let stats = sorted[i][1];
    if i > 0 && before(sorted[i], sorted[i - 1]) {
      place = i + 1;
    }
    push(result, [place, name, stats["points"]]);
    i = i + 1;
  }
  return result;
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) {
      out[i] = out[i - 1];
      i = i - 1;
    }
    out[i] = x;
  }
  return out;
}
fn before(a, b) {
  let name_a = a[0];
  let stats_a = a[1];
  let name_b = b[0];
  let stats_b = b[1];
  let diff_a = stats_a["scored"] - stats_a["conceded"];
  let diff_b = stats_b["scored"] - stats_b["conceded"];
  if stats_a["points"] != stats_b["points"] {
    return stats_a["points"] > stats_b["points"];
  }
  if diff_a != diff_b {
    return diff_a > diff_b;
  }
  if stats_a["scored"] != stats_b["scored"] {
    return stats_a["scored"] > stats_b["scored"];
  }
  return name_a < name_b;
}
```

### fall
```
fn main(input) {
  let rows = [];
  for row in input {
    let new_row = "";
    for c in row {
      new_row = new_row + c;
    }
    push(rows, new_row);
  }
  let height = len(rows);
  let width = len(rows[0]);
  let grid = [];
  for r in height {
    let row = [];
    for c in width {
      push(row, rows[r][c]);
    }
    push(grid, row);
  }
  for c in width {
    for r in height {
      if grid[r][c] == "o" {
        grid[r][c] = ".";
        let fall_to = r;
        while fall_to + 1 < height && grid[fall_to + 1][c] == "." {
          fall_to = fall_to + 1;
        }
        grid[fall_to][c] = "o";
      }
    }
  }
  let cleared = 0;
  let r = 0;
  while r < height {
    let all_full = true;
    let has_stone = false;
    for c in width {
      if grid[r][c] != "o" && grid[r][c] != "#" {
        all_full = false;
      }
      if grid[r][c] == "o" {
        has_stone = true;
      }
    }
    if all_full && has_stone {
      for c in width {
        if grid[r][c] == "o" {
          grid[r][c] = ".";
          cleared = cleared + 1;
        }
      }
      r = r + 1;
    } else {
      r = r + 1;
    }
  }
  let result_rows = [];
  for row in grid {
    let row_str = "";
    for cell in row {
      row_str = row_str + cell;
    }
    push(result_rows, row_str);
  }
  return {"rows": result_rows, "cleared": cleared};
}
```

### gaps
```
fn main(input) {
  let from = input["from"];
  let to = input["to"];
  let busy = input["busy"];
  if len(busy) == 0 {
    if to - from >= 5 {
      return [[from, to]];
    } else {
      return [];
    }
  }
  let events = [];
  for interval in busy {
    push(events, [interval[0], "start"]);
    push(events, [interval[1], "end"]);
  }
  let sorted = sort(events);
  let result = [];
  let last_end = from;
  let depth = 0;
  for event in sorted {
    let time = event[0];
    let type = event[1];
    if type == "start" {
      if depth == 0 && time > last_end {
        let gap_len = time - last_end;
        if gap_len >= 5 {
          if last_end < from {
            last_end = from;
          }
          if last_end < time && time <= to {
            push(result, [last_end, time]);
          }
        }
      }
      depth = depth + 1;
    } else {
      depth = depth - 1;
      if depth == 0 {
        last_end = time;
      }
    }
  }
  if last_end < to {
    if to - last_end >= 5 {
      push(result, [last_end, to]);
    }
  }
  return result;
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) {
      out[i] = out[i - 1];
      i = i - 1;
    }
    out[i] = x;
  }
  return out;
}
fn before(a, b) {
  if a[0] != b[0] {
    return a[0] < b[0];
  }
  return a[1] == "end";
}
```

### typing
```
fn main(input) {
  let text = "";
  let history = [""];
  let undo_pos = 0;
  for key in input {
    if key == "back" {
      if len(text) > 0 {
        text = slice(text, 0, len(text) - 1);
        push(history, text);
        undo_pos = 0;
      }
    } else if key == "clear" {
      text = "";
      push(history, text);
      undo_pos = 0;
    } else if key == "undo" {
      if undo_pos < len(history) - 1 {
        undo_pos = undo_pos + 1;
        text = history[len(history) - 1 - undo_pos];
      }
    } else if key == "redo" {
      if undo_pos > 0 {
        undo_pos = undo_pos - 1;
        text = history[len(history) - 1 - undo_pos];
      }
    } else {
      if undo_pos > 0 {
        while undo_pos > 0 {
          remove(history, len(history) - 1);
          undo_pos = undo_pos - 1;
        }
      }
      text = text + key;
      push(history, text);
      undo_pos = 0;
    }
  }
  let undos_possible = len(history) - 1 - undo_pos;
  return {"text": text, "undos": undos_possible};
}
fn slice(s, a, b) {
  let out = "";
  for k in b - a {
    out = out + s[a + k];
  }
  return out;
}
```

### brackets
```
fn main(input) {
  let stack = [];
  let i = 0;
  let in_string = false;
  let string_start = null;
  let max_depth = 0;
  while i < len(input) {
    let c = input[i];
    if in_string {
      if c == "'" {
        in_string = false;
      }
    } else if c == "'" {
      in_string = true;
      string_start = i;
    } else if c == "(" || c == "[" || c == "{" {
      push(stack, [c, i]);
      if len(stack) > max_depth {
        max_depth = len(stack);
      }
    } else if c == ")" || c == "]" || c == "}" {
      if len(stack) == 0 {
        return {"ok": false, "at": i, "deep": max_depth};
      }
      let last = stack[len(stack) - 1];
      let last_char = last[0];
      if c == ")" && last_char != "(" || c == "]" && last_char != "[" || c == "}" && last_char != "{" {
        return {"ok": false, "at": i, "deep": max_depth};
      }
      remove(stack, len(stack) - 1);
    }
    i = i + 1;
  }
  if in_string {
    return {"ok": false, "at": string_start, "deep": max_depth};
  }
  if len(stack) > 0 {
    return {"ok": false, "at": stack[0][1], "deep": max_depth};
  }
  return {"ok": true, "at": null, "deep": max_depth};
}
```

### tills
```
fn main(input) {
  let tills_count = input["tills"];
  let people = input["people"];
  let till_free_at = [];
  for i in tills_count {
    push(till_free_at, 0);
  }
  let starts = [];
  let longest_wait = 0;
  let till_used = {};
  for i in tills_count {
    till_used[i + 1] = false;
  }
  for person in people {
    let arrives = person[0];
    let duration = person[1];
    let best_till = -1;
    let earliest_free = null;
    for i in tills_count {
      if earliest_free == null || till_free_at[i] < earliest_free {
        earliest_free = till_free_at[i];
        best_till = i;
      }
    }
    let start_time = arrives;
    if till_free_at[best_till] > arrives {
      start_time = till_free_at[best_till];
    }
    let wait_time = start_time - arrives;
    if wait_time > longest_wait {
      longest_wait = wait_time;
    }
    till_free_at[best_till] = start_time + duration;
    till_used[best_till + 1] = true;
    push(starts, [best_till + 1, start_time]);
  }
  let idle_till = null;
  for i in tills_count {
    if till_used[i + 1] == false {
      idle_till = i + 1;
      break;
    }
  }
  return {"starts": starts, "longest": longest_wait, "idle": idle_till};
}
```