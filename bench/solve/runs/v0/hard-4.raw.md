### bank

```
fn main(input) {
  let accounts = {};
  let history = [];
  let failures = 0;
  let locked = false;
  
  for cmd in input {
    if locked {
      if cmd[0] == "undo" {
        locked = false;
        failures = 0;
      }
      continue;
    }
    
    let success = false;
    
    if cmd[0] == "in" {
      let who = cmd[1];
      let n = cmd[2];
      if accounts[who] == null {
        accounts[who] = [0, false];
      }
      accounts[who][0] = accounts[who][0] + n;
      push(history, cmd);
      success = true;
    } else if cmd[0] == "out" {
      let who = cmd[1];
      let n = cmd[2];
      if accounts[who] != null && accounts[who][1] == false && accounts[who][0] >= n {
        accounts[who][0] = accounts[who][0] - n;
        push(history, cmd);
        success = true;
      }
    } else if cmd[0] == "move" {
      let a = cmd[1];
      let b = cmd[2];
      let n = cmd[3];
      if a != b && accounts[a] != null && accounts[b] != null && accounts[a][1] == false && accounts[a][0] >= n {
        accounts[a][0] = accounts[a][0] - n;
        accounts[b][0] = accounts[b][0] + n;
        push(history, cmd);
        success = true;
      }
    } else if cmd[0] == "freeze" {
      let who = cmd[1];
      if accounts[who] != null && accounts[who][1] == false {
        accounts[who][1] = true;
        push(history, cmd);
        success = true;
      }
    } else if cmd[0] == "thaw" {
      let who = cmd[1];
      if accounts[who] != null && accounts[who][1] == true {
        accounts[who][1] = false;
        push(history, cmd);
        success = true;
      }
    } else if cmd[0] == "undo" {
      if len(history) > 0 {
        let last = remove(history, len(history) - 1);
        if last[0] == "in" {
          remove(accounts, last[1]);
        } else if last[0] == "out" {
          accounts[last[1]][0] = accounts[last[1]][0] + last[2];
        } else if last[0] == "move" {
          accounts[last[1]][0] = accounts[last[1]][0] + last[3];
          accounts[last[2]][0] = accounts[last[2]][0] - last[3];
        } else if last[0] == "freeze" {
          accounts[last[1]][1] = false;
        } else if last[0] == "thaw" {
          accounts[last[1]][1] = true;
        }
        success = true;
        failures = 0;
      }
    }
    
    if success {
      failures = 0;
    } else {
      failures = failures + 1;
      if failures >= 3 {
        locked = true;
      }
    }
  }
  
  let out = [];
  for name in accounts {
    push(out, [name, accounts[name][0], accounts[name][1]]);
  }
  out = sort(out);
  return {"accounts": out, "failed": failures, "locked": locked};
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
  return a[0] < b[0];
}
```

### lots

```
fn main(input) {
  let open = [];
  let profit = 0;
  
  for trade in input {
    let side = trade[0];
    let qty = trade[1];
    let price = trade[2];
    
    if side == "buy" {
      let closed = 0;
      while qty > 0 && len(open) > 0 && open[0][1] < 0 {
        let lot = open[0];
        let close_qty = -lot[1];
        if close_qty <= qty {
          remove(open, 0);
          profit = profit + close_qty * (price - lot[0]);
          qty = qty - close_qty;
          closed = closed + 1;
        } else {
          profit = profit + qty * (price - lot[0]);
          open[0][1] = lot[1] + qty;
          qty = 0;
        }
      }
      profit = profit - closed;
      if qty > 0 {
        push(open, [price, qty]);
      }
    } else {
      let closed = 0;
      while qty > 0 && len(open) > 0 && open[0][1] > 0 {
        let lot = open[0];
        let close_qty = lot[1];
        if close_qty <= qty {
          remove(open, 0);
          profit = profit + close_qty * (lot[0] - price);
          qty = qty - close_qty;
          closed = closed + 1;
        } else {
          profit = profit + qty * (lot[0] - price);
          open[0][1] = lot[1] - qty;
          qty = 0;
        }
      }
      profit = profit - closed;
      if qty > 0 {
        push(open, [price, -qty]);
      }
    }
  }
  
  return {"profit": profit, "open": open};
}
```

### calc

```
fn main(input) {
  let pos = 0;
  let result = parse_expr(input, [0]);
  if result == null || result[1] != len(input) {
    return null;
  }
  return result[0];
}

fn parse_expr(s, pos_arr) {
  let val = parse_term(s, pos_arr);
  if val == null { return null; }
  
  while pos_arr[0] < len(s) {
    skip_space(s, pos_arr);
    if pos_arr[0] >= len(s) { break; }
    let c = s[pos_arr[0]];
    if c == "+" {
      pos_arr[0] = pos_arr[0] + 1;
      let right = parse_term(s, pos_arr);
      if right == null { return null; }
      val = val + right;
    } else if c == "-" {
      pos_arr[0] = pos_arr[0] + 1;
      let right = parse_term(s, pos_arr);
      if right == null { return null; }
      val = val - right;
    } else {
      break;
    }
  }
  return [val, pos_arr[0]];
}

fn parse_term(s, pos_arr) {
  let val = parse_factor(s, pos_arr);
  if val == null { return null; }
  
  while pos_arr[0] < len(s) {
    skip_space(s, pos_arr);
    if pos_arr[0] >= len(s) { break; }
    let c = s[pos_arr[0]];
    if c == "*" {
      pos_arr[0] = pos_arr[0] + 1;
      let right = parse_factor(s, pos_arr);
      if right == null { return null; }
      val = val * right;
    } else if c == "/" {
      pos_arr[0] = pos_arr[0] + 1;
      let right = parse_factor(s, pos_arr);
      if right == null { return null; }
      if right == 0 { return null; }
      val = val / right;
    } else {
      break;
    }
  }
  return val;
}

fn parse_factor(s, pos_arr) {
  skip_space(s, pos_arr);
  if pos_arr[0] >= len(s) { return null; }
  
  let neg = false;
  if s[pos_arr[0]] == "-" {
    neg = true;
    pos_arr[0] = pos_arr[0] + 1;
  }
  
  let val = parse_power(s, pos_arr);
  if val == null { return null; }
  if neg { val = -val; }
  return val;
}

fn parse_power(s, pos_arr) {
  let val = parse_unary(s, pos_arr);
  if val == null { return null; }
  
  skip_space(s, pos_arr);
  if pos_arr[0] < len(s) && s[pos_arr[0]] == "^" {
    pos_arr[0] = pos_arr[0] + 1;
    let right = parse_factor(s, pos_arr);
    if right == null { return null; }
    if right < 0 { return null; }
    val = power(val, right);
    if val == null { return null; }
  }
  
  return val;
}

fn parse_unary(s, pos_arr) {
  let val = parse_primary(s, pos_arr);
  if val == null { return null; }
  
  while pos_arr[0] < len(s) {
    skip_space(s, pos_arr);
    if pos_arr[0] >= len(s) { break; }
    if s[pos_arr[0]] == "!" {
      pos_arr[0] = pos_arr[0] + 1;
      if val < 0 || val > 10 { return null; }
      val = factorial(val);
    } else {
      break;
    }
  }
  return val;
}

fn parse_primary(s, pos_arr) {
  skip_space(s, pos_arr);
  if pos_arr[0] >= len(s) { return null; }
  
  if s[pos_arr[0]] == "(" {
    pos_arr[0] = pos_arr[0] + 1;
    let val = parse_expr(s, pos_arr);
    if val == null { return null; }
    skip_space(s, pos_arr);
    if pos_arr[0] >= len(s) || s[pos_arr[0]] != ")" { return null; }
    pos_arr[0] = pos_arr[0] + 1;
    return val;
  }
  
  let num_str = "";
  while pos_arr[0] < len(s) && s[pos_arr[0]] >= "0" && s[pos_arr[0]] <= "9" {
    num_str = num_str + s[pos_arr[0]];
    pos_arr[0] = pos_arr[0] + 1;
  }
  
  if num_str == "" { return null; }
  return int(num_str);
}

fn skip_space(s, pos_arr) {
  while pos_arr[0] < len(s) && s[pos_arr[0]] == " " {
    pos_arr[0] = pos_arr[0] + 1;
  }
}

fn factorial(n) {
  if n == 0 { return 1; }
  if n == 1 { return 1; }
  if n == 2 { return 2; }
  if n == 3 { return 6; }
  if n == 4 { return 24; }
  if n == 5 { return 120; }
  if n == 6 { return 720; }
  if n == 7 { return 5040; }
  if n == 8 { return 40320; }
  if n == 9 { return 362880; }
  if n == 10 { return 3628800; }
  return null;
}

fn power(a, b) {
  let result = 1;
  for i in b {
    result = result * a;
    if result > 1000000 { return null; }
  }
  return result;
}
```

### sessions

```
fn main(input) {
  let sessions = [];
  let current = null;
  
  for i in len(input) {
    let second = input[i][0];
    let value = input[i][1];
    
    if value == 0 {
      if current != null && len(current[2]) >= 3 {
        let sorted = sort(current[2]);
        let range = sorted[len(sorted) - 1] - sorted[0];
        if range >= 5 {
          push(sessions, [current[0], current[1], sorted[len(sorted) / 2]]);
        }
      }
      current = null;
    } else {
      if current == null || second > current[1] + 10 {
        if current != null && len(current[2]) >= 3 {
          let sorted = sort(current[2]);
          let range = sorted[len(sorted) - 1] - sorted[0];
          if range >= 5 {
            push(sessions, [current[0], current[1], sorted[len(sorted) / 2]]);
          }
        }
        current = [second, second, [value]];
      } else {
        current[1] = second;
        push(current[2], value);
      }
    }
  }
  
  if current != null && len(current[2]) >= 3 {
    let sorted = sort(current[2]);
    let range = sorted[len(sorted) - 1] - sorted[0];
    if range >= 5 {
      push(sessions, [current[0], current[1], sorted[len(sorted) / 2]]);
    }
  }
  
  let result = [];
  for s in sessions {
    if len(result) == 0 {
      push(result, s);
    } else {
      let last = result[len(result) - 1];
      if s[0] - last[1] <= 15 && s[2] == last[2] {
        result[len(result) - 1] = [last[0], s[1], s[2]];
      } else {
        push(result, s);
      }
    }
  }
  
  return result;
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
```

### book

```
fn main(input) {
  let bids = [];
  let asks = [];
  let trades = [];
  let orders = {};
  
  for cmd in input {
    if cmd[0] == "buy" {
      let id = cmd[1];
      let price = cmd[2];
      let qty = cmd[3];
      
      let trade_i = 0;
      while trade_i < len(asks) && qty > 0 {
        let ask = asks[trade_i];
        if ask[1] <= price {
          let trade_qty = qty;
          if ask[2] < trade_qty { trade_qty = ask[2]; }
          push(trades, [id, ask[0], ask[1], trade_qty]);
          qty = qty - trade_qty;
          ask[2] = ask[2] - trade_qty;
          if ask[2] == 0 {
            remove(asks, trade_i);
          } else {
            trade_i = trade_i + 1;
          }
        } else {
          trade_i = trade_i + 1;
        }
      }
      
      if qty > 0 {
        push(bids, [id, price, qty]);
        bids = sort_bids(bids);
      }
      orders[id] = "bid";
    } else if cmd[0] == "sell" {
      let id = cmd[1];
      let price = cmd[2];
      let qty = cmd[3];
      
      let trade_i = 0;
      while trade_i < len(bids) && qty > 0 {
        let bid = bids[trade_i];
        if bid[1] >= price {
          let trade_qty = qty;
          if bid[2] < trade_qty { trade_qty = bid[2]; }
          push(trades, [bid[0], id, bid[1], trade_qty]);
          qty = qty - trade_qty;
          bid[2] = bid[2] - trade_qty;
          if bid[2] == 0 {
            remove(bids, trade_i);
          } else {
            trade_i = trade_i + 1;
          }
        } else {
          trade_i = trade_i + 1;
        }
      }
      
      if qty > 0 {
        push(asks, [id, price, qty]);
        asks = sort_asks(asks);
      }
      orders[id] = "ask";
    } else if cmd[0] == "cancel" {
      let id = cmd[1];
      if orders[id] == "bid" {
        for i in len(bids) {
          if bids[i][0] == id {
            remove(bids, i);
            break;
          }
        }
      } else if orders[id] == "ask" {
        for i in len(asks) {
          if asks[i][0] == id {
            remove(asks, i);
            break;
          }
        }
      }
      remove(orders, id);
    } else if cmd[0] == "cut" {
      let id = cmd[1];
      let new_qty = cmd[2];
      if orders[id] == "bid" {
        for i in len(bids) {
          if bids[i][0] == id {
            if new_qty < bids[i][2] {
              bids[i][2] = new_qty;
            } else if new_qty > bids[i][2] {
              bids[i][2] = new_qty;
              let moved = remove(bids, i);
              push(bids, moved);
              bids = sort_bids(bids);
            }
            break;
          }
        }
      } else if orders[id] == "ask" {
        for i in len(asks) {
          if asks[i][0] == id {
            if new_qty < asks[i][2] {
              asks[i][2] = new_qty;
            } else if new_qty > asks[i][2] {
              asks[i][2] = new_qty;
              let moved = remove(asks, i);
              push(asks, moved);
              asks = sort_asks(asks);
            }
            break;
          }
        }
      }
      if new_qty == 0 {
        if orders[id] == "bid" {
          for i in len(bids) {
            if bids[i][0] == id {
              remove(bids, i);
              break;
            }
          }
        } else if orders[id] == "ask" {
          for i in len(asks) {
            if asks[i][0] == id {
              remove(asks, i);
              break;
            }
          }
        }
        remove(orders, id);
      }
    }
  }
  
  return {"trades": trades, "bids": bids, "asks": asks};
}

fn sort_bids(bids) {
  let out = [];
  for bid in bids {
    push(out, bid);
    let i = len(out) - 1;
    while i > 0 && before_bid(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn sort_asks(asks) {
  let out = [];
  for ask in asks {
    push(out, ask);
    let i = len(out) - 1;
    while i > 0 && before_ask(out[i], out[i - 1]) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before_bid(a, b) {
  return a[1] > b[1];
}

fn before_ask(a, b) {
  return a[1] < b[1];
}
```

### workdays

```
fn main(input) {
  let from = input["from"];
  let add = input["add"];
  let off = input["off"];
  
  let off_set = {};
  for item in off {
    let key = str(item[0]) + "," + str(item[1]);
    off_set[key] = true;
  }
  
  let y = from[0];
  let m = from[1];
  let d = from[2];
  
  if add == 0 {
    if is_working(y, m, d, off_set) {
      return [y, m, d];
    }
    while true {
      let next = next_day(y, m, d);
      y = next[0];
      m = next[1];
      d = next[2];
      if is_working(y, m, d, off_set) {
        return [y, m, d];
      }
    }
  } else if add > 0 {
    for i in add {
      while true {
        let next = next_day(y, m, d);
        y = next[0];
        m = next[1];
        d = next[2];
        if is_working(y, m, d, off_set) {
          break;
        }
      }
    }
    return [y, m, d];
  } else {
    for i in -add {
      while true {
        let prev = prev_day(y, m, d);
        y = prev[0];
        m = prev[1];
        d = prev[2];
        if is_working(y, m, d, off_set) {
          break;
        }
      }
    }
    return [y, m, d];
  }
}

fn is_working(y, m, d, off_set) {
  let dow = day_of_week(y, m, d);
  if dow == 0 || dow == 6 { return false; }
  
  let key = str(m) + "," + str(d);
  if off_set[key] == true { return false; }
  
  if dow == 1 {
    let prev_key = str(m) + "," + str(d - 1);
    if off_set[prev_key] == true { return false; }
  }
  
  return true;
}

fn day_of_week(y, m, d) {
  let days = dayNumber(y, m, d);
  return days % 7;
}

fn dayNumber(y, m, d) {
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 {
    n = n + monthDays(y, k + 1);
  }
  return n;
}

fn monthDays(y, m) {
  if m == 2 && leap(y) { return 29; }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

fn leap(y) {
  return y % 4 == 0 && y % 100 != 0 || y % 400 == 0;
}

fn next_day(y, m, d) {
  let days_in_month = monthDays(y, m);
  if d < days_in_month {
    return [y, m, d + 1];
  }
  if m < 12 {
    return [y, m + 1, 1];
  }
  return [y + 1, 1, 1];
}

fn prev_day(y, m, d) {
  if d > 1 {
    return [y, m, d - 1];
  }
  if m > 1 {
    return [y, m - 1, monthDays(y, m - 1)];
  }
  return [y - 1, 12, 31];
}
```

### justify

```
fn main(input) {
  let text = input["text"];
  let width = input["width"];
  
  let words = split_words(text);
  if len(words) == 0 { return []; }
  
  let lines = [];
  let i = 0;
  
  while i < len(words) {
    let line_words = [];
    let line_len = 0;
    
    while i < len(words) {
      let word = words[i];
      let needed = len(word);
      if len(line_words) > 0 { needed = needed + 1; }
      
      if line_len + needed <= width {
        push(line_words, word);
        line_len = line_len + needed;
        i = i + 1;
      } else {
        break;
      }
    }
    
    if len(line_words) == 0 {
      let word = words[i];
      while len(word) > width {
        push(lines, slice(word, 0, width - 1) + "-");
        word = slice(word, width - 1, len(word));
      }
      push(line_words, word);
      i = i + 1;
    }
    
    push(lines, format_line(line_words, width, i >= len(words)));
  }
  
  return lines;
}

fn split_words(text) {
  let words = [];
  let current = "";
  for c in text {
    if c == " " {
      if current != "" {
        push(words, current);
        current = "";
      }
    } else {
      current = current + c;
    }
  }
  if current != "" {
    push(words, current);
  }
  return words;
}

fn format_line(words, width, is_last) {
  if is_last || len(words) == 1 {
    let result = words[0];
    for i in len(words) - 1 {
      result = result + " " + words[i + 1];
    }
    while len(result) < width {
      result = result + ".";
    }
    return result;
  }
  
  let total_chars = 0;
  for w in words {
    total_chars = total_chars + len(w);
  }
  
  let total_spaces = width - total_chars;
  let gaps = len(words) - 1;
  let spaces_per_gap = total_spaces / gaps;
  let extra_spaces = total_spaces % gaps;
  
  let result = words[0];
  for i in gaps {
    let spaces = spaces_per_gap;
    if i >= gaps - extra_spaces {
      spaces = spaces + 1;
    }
    for j in spaces {
      result = result + " ";
    }
    result = result + words[i + 1];
  }
  
  return result;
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
  let code = input["code"];
  let in_data = input["in"];
  
  let stack = [];
  let output = [];
  let slots = {};
  let pc = 0;
  let calls = [];
  let in_ptr = 0;
  let steps = 0;
  let error = null;
  
  while steps < 201 {
    if pc < 0 || pc > len(code) {
      break;
    }
    if pc == len(code) {
      break;
    }
    
    let instr = code[pc];
    steps = steps + 1;
    
    if instr == "read" {
      let val = -1;
      if in_ptr < len(in_data) {
        val = in_data[in_ptr];
        in_ptr = in_ptr + 1;
      }
      push(stack, val);
      pc = pc + 1;
    } else if instr == "add" {
      if len(stack) < 2 {
        error = "stack";
        break;
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a + b);
      pc = pc + 1;
    } else if instr == "sub" {
      if len(stack) < 2 {
        error = "stack";
        break;
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a - b);
      pc = pc + 1;
    } else if instr == "mul" {
      if len(stack) < 2 {
        error = "stack";
        break;
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a * b);
      pc = pc + 1;
    } else if instr == "dup" {
      if len(stack) < 1 {
        error = "stack";
        break;
      }
      push(stack, stack[len(stack) - 1]);
      pc = pc + 1;
    } else if instr == "swap" {
      if len(stack) < 2 {
        error = "stack";
        break;
      }
      let a = stack[len(stack) - 1];
      let b = stack[len(stack) - 2];
      stack[len(stack) - 1] = b;
      stack[len(stack) - 2] = a;
      pc = pc + 1;
    } else if instr == "drop" {
      if len(stack) < 1 {
        error = "stack";
        break;
      }
      remove(stack, len(stack) - 1);
      pc = pc + 1;
    } else if instr == "out" {
      if len(stack) < 1 {
        error = "stack";
        break;
      }
      push(output, remove(stack, len(stack) - 1));
      pc = pc + 1;
    } else if instr == "ret" {
      if len(calls) == 0 {
        error = "return";
        break;
      }
      pc = remove(calls, len(calls) - 1);
    } else if instr == "halt" {
      pc = pc + 1;
      break;
    } else if instr[0] == "push" {
      push(stack, instr[1]);
      pc = pc + 1;
    } else if instr[0] == "jump" {
      let k = instr[1];
      if k < 0 || k > len(code) {
        error = "jump";
        break;
      }
      pc = k;
    } else if instr[0] == "jz" {
      if len(stack) < 1 {
        error = "stack";
        break;
      }
      let val = remove(stack, len(stack) - 1);
      if val == 0 {
        let k = instr[1];
        if k < 0 || k > len(code) {
          error = "jump";
          break;
        }
        pc = k;
      } else {
        pc = pc + 1;
      }
    } else if instr[0] == "call" {
      let k = instr[1];
      if k < 0 || k > len(code) {
        error = "jump";
        break;
      }
      push(calls, pc + 1);
      pc = k;
    } else if instr[0] == "load" {
      let s = instr[1];
      let val = 0;
      if slots[s] != null {
        val = slots[s];
      }
      push(stack, val);
      pc = pc + 1;
    } else if instr[0] == "store" {
      if len(stack) < 1 {
        error = "stack";
        break;
      }
      let s = instr[1];
      slots[s] = remove(stack, len(stack) - 1);
      pc = pc + 1;
    } else {
      pc = pc + 1;
    }
  }
  
  if steps >= 201 {
    error = "steps";
  }
  
  let end = "ok";
  if error != null { end = error; }
  
  return {"out": output, "end": end, "steps": steps};
}
```

### routes

```
fn main(input) {
  let roads = input["roads"];
  let from = input["from"];
  let to = input["to"];
  let tickets = input["tickets"];
  
  if from == to {
    return {"cost": 0, "path": [from], "tickets": 0};
  }
  
  let graph = {};
  for road in roads {
    let a = road[0];
    let b = road[1];
    let cost = road[2];
    
    if graph[a] == null { graph[a] = []; }
    if graph[b] == null { graph[b] = []; }
    push(graph[a], [b, cost]);
    push(graph[b], [a, cost]);
  }
  
  if graph[from] == null { return null; }
  
  let best = null;
  let result = dijkstra(graph, from, to, tickets);
  
  return result;
}

fn dijkstra(graph, from, to, max_tickets) {
  let visited = {};
  let pq = [];
  push(pq, [0, 0, from, [], 0]);
  
  let best = null;
  
  while len(pq) > 0 {
    let curr = remove(pq, 0);
    let cost = curr[0];
    let last_ticket = curr[1];
    let node = curr[2];
    let path = curr[3];
    let tickets_used = curr[4];
    
    if node == to {
      if best == null || is_better(cost, len(path), tickets_used, path, best[0], best[1], best[2], best[3]) {
        best = [cost, len(path), tickets_used, path];
      }
      continue;
    }
    
    let key = node + ":" + str(last_ticket) + ":" + str(tickets_used);
    if visited[key] == true { continue; }
    visited[key] = true;
    
    if graph[node] == null { continue; }
    
    for edge in graph[node] {
      let next_node = edge[0];
      let edge_cost = edge[1];
      
      let new_path = [];
      for p in path { push(new_path, p); }
      push(new_path, next_node);
      
      let new_cost = cost + edge_cost;
      if last_ticket == 0 && tickets_used < max_tickets {
        new_cost = cost + edge_cost / 2;
      }
      
      push(pq, [new_cost, 1 - last_ticket, next_node, new_path, tickets_used + (1 - last_ticket)]);
      push(pq, [cost + edge_cost, 0, next_node, new_path, tickets_used]);
      
      pq = sort_pq(pq);
    }
  }
  
  if best == null { return null; }
  
  let path_result = [from];
  for p in best[3] { push(path_result, p); }
  
  return {"cost": best[0], "path": path_result, "tickets": best[2]};
}

fn is_better(c1, l1, t1, p1, c2, l2, t2, p2) {
  if c1 != c2 { return c1 < c2; }
  if l1 != l2 { return l1 < l2; }
  if t1 != t2 { return t1 < t2; }
  for i in l1 {
    if p1[i] != p2[i] { return p1[i] < p2[i]; }
  }
  return false;
}

fn sort_pq(pq) {
  let out = [];
  for item in pq {
    push(out, item);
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

### crew

```
fn main(input) {
  let jobs = input["jobs"];
  let crew = input["crew"];
  
  if len(jobs) == 0 { return {"end": 0, "log": []}; }
  
  let graph = {};
  let job_map = {};
  let chains = {};
  
  for job in jobs {
    job_map[job["id"]] = job;
  }
  
  for job in jobs {
    let id = job["id"];
    for dep in job["after"] {
      if job_map[dep] == null { return null; }
    }
  }
  
  for job in jobs {
    if compute_chain(job["id"], job_map, chains) == null {
      return null;
    }
  }
  
  let workers = [];
  for i in crew {
    push(workers, 0);
  }
  
  let finished = {};
  let log = [];
  let current_time = 0;
  
  while len(finished) < len(jobs) {
    let available = [];
    for i in crew {
      if workers[i] <= current_time {
        push(available, i + 1);
      }
    }
    
    if len(available) == 0 {
      let min_time = 1000000;
      for i in crew {
        if workers[i] < min_time { min_time = workers[i]; }
      }
      current_time = min_time;
      continue;
    }
    
    let best_job = null;
    let best_chain = -1;
    let best_id = "";
    
    for job in jobs {
      if finished[job["id"]] == true { continue; }
      
      let ready = true;
      for dep in job["after"] {
        if finished[dep] != true { ready = false; break; }
      }
      
      if ready {
        let c = chains[job["id"]];
        if c > best_chain || c == best_chain && job["id"] < best_id {
          best_job = job;
          best_chain = c;
          best_id = job["id"];
        }
      }
    }
    
    if best_job == null {
      break;
    }
    
    let worker = available[0];
    let start_time = current_time;
    workers[worker - 1] = current_time + best_job["takes"] + 1;
    finished[best_job["id"]] = true;
    push(log, [best_job["id"], worker, start_time]);
  }
  
  let end_time = 0;
  for i in crew {
    if workers[i] > 0 { end_time = workers[i] - 1; break; }
  }
  
  return {"end": end_time, "log": log};
}

fn compute_chain(id, job_map, chains) {
  if chains[id] != null { return chains[id]; }
  
  let job = job_map[id];
  let max_child = 0;
  
  for dep in job["after"] {
    let child_chain = compute_chain(dep, job_map, chains);
    if child_chain == null { return null; }
    if child_chain > max_child { max_child = child_chain; }
  }
  
  let result = job["takes"] + max_child;
  chains[id] = result;
  return result;
}
```

### cache

```
fn main(input) {
  let room = input["room"];
  let steps = input["steps"];
  
  let keys = {};
  let lru = [];
  let answers = [];
  let pushed = [];
  let pinned = {};
  
  for step in steps {
    let t = step[0];
    let op = step[1];
    
    let to_remove = [];
    for key in keys {
      if keys[key][1] > 0 && keys[key][1] <= t {
        push(to_remove, key);
      }
    }
    for k in to_remove {
      remove(keys, k);
      for i in len(lru) {
        if lru[i] == k {
          remove(lru, i);
          break;
        }
      }
    }
    
    if op == "get" {
      let key = step[2];
      if keys[key] != null {
        push(answers, keys[key][0]);
        for i in len(lru) {
          if lru[i] == key {
            remove(lru, i);
            break;
          }
        }
        push(lru, key);
      } else {
        push(answers, null);
      }
    } else if op == "set" {
      let key = step[2];
      let value = step[3];
      let life = step[4];
      
      let expire = 0;
      if life > 0 { expire = t + life; }
      
      if keys[key] != null {
        keys[key] = [value, expire];
        for i in len(lru) {
          if lru[i] == key {
            remove(lru, i);
            break;
          }
        }
        push(lru, key);
      } else {
        if len(keys) >= room {
          while true {
            let removed = false;
            for i in len(lru) {
              let check_key = lru[i];
              if pinned[check_key] != true {
                push(pushed, check_key);
                remove(keys, check_key);
                remove(lru, i);
                removed = true;
                break;
              }
            }
            if removed { break; }
            if len(keys) < room { break; }
            break;
          }
        }
        
        if len(keys) < room {
          keys[key] = [value, expire];
          push(lru, key);
        }
      }
    } else if op == "pin" {
      let key = step[2];
      if keys[key] != null {
        if pinned[key] == true {
          pinned[key] = false;
        } else {
          pinned[key] = true;
        }
      }
    }
  }
  
  let result_keys = [];
  for i in len(lru) - 1 {
    let idx = len(lru) - 1 - i;
    result_keys[i] = lru[idx];
  }
  
  return {"answers": answers, "pushed": pushed, "keys": result_keys};
}
```

### league

```
fn main(input) {
  let table = {};
  let head_to_head = {};
  
  for game in input {
    let home = game[0];
    let away = game[1];
    let hg = game[2];
    let ag = game[3];
    
    if table[home] == null {
      table[home] = [0, 0, 0, 0, 0];
    }
    if table[away] == null {
      table[away] = [0, 0, 0, 0, 0];
    }
    
    table[home][2] = table[home][2] + hg;
    table[home][3] = table[home][3] + ag;
    table[away][2] = table[away][2] + ag;
    table[away][3] = table[away][3] + hg;
    
    let key = home + ":" + away;
    if head_to_head[key] == null {
      head_to_head[key] = [0, 0, 0, 0];
    }
    
    if hg > ag {
      table[home][0] = table[home][0] + 3;
      head_to_head[key][0] = head_to_head[key][0] + 3;
    } else if ag > hg {
      table[away][0] = table[away][0] + 3;
      head_to_head[key][1] = head_to_head[key][1] + 3;
    } else {
      table[home][0] = table[home][0] + 1;
      table[away][0] = table[away][0] + 1;
      head_to_head[key][0] = head_to_head[key][0] + 1;
      head_to_head[key][1] = head_to_head[key][1] + 1;
    }
    
    if hg >= 5 {
      table[home][0] = table[home][0] - 1;
    }
    if ag >= 5 {
      table[away][0] = table[away][0] - 1;
    }
  }
  
  let result = [];
  for name in table {
    push(result, [name, table[name]]);
  }
  
  result = sort_teams(result, head_to_head);
  
  let final_result = [];
  let place = 1;
  for i in len(result) {
    let team_name = result[i][0];
    let team_data = result[i][1];
    let points = team_data[0];
    
    if i > 0 {
      let prev_name = result[i - 1][0];
      let prev_data = result[i - 1][1];
      
      if team_data[0] != prev_data[0] || team_data[2] - team_data[3] != prev_data[2] - prev_data[3] || team_data[2] != prev_data[2] {
        place = i + 1;
      }
    }
    
    push(final_result, [place, team_name, points]);
  }
  
  return final_result;
}

fn sort_teams(teams, head_to_head) {
  let out = [];
  for team in teams {
    push(out, team);
    let i = len(out) - 1;
    while i > 0 && before_team(out[i], out[i - 1], head_to_head) {
      let t = out[i];
      out[i] = out[i - 1];
      out[i - 1] = t;
      i = i - 1;
    }
  }
  return out;
}

fn before_team(a, b, head_to_head) {
  let a_name = a[0];
  let b_name = b[0];
  let a_data = a[1];
  let b_data = b[1];
  
  if a_data[0] != b_data[0] { return a_data[0] > b_data[0]; }
  
  let h2h_a = 0;
  let h2h_b = 0;
  let key1 = a_name + ":" + b_name;
  let key2 = b_name + ":" + a_name;
  if head_to_head[key1] != null {
    h2h_a = head_to_head[key1][0];
  }
  if head_to_head[key2] != null {
    h2h_b = head_to_head[key2][1];
  }
  
  if h2h_a + h2h_b > 0 && h2h_a != h2h_b { return h2h_a > h2h_b; }
  
  let a_diff = a_data[2] - a_data[3];
  let b_diff = b_data[2] - b_data[3];
  if a_diff != b_diff { return a_diff > b_diff; }
  
  if a_data[2] != b_data[2] { return a_data[2] > b_data[2]; }
  
  return a_name < b_name;
}
```