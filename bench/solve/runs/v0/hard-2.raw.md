### bank
```
fn main(input) {
  let acc = {};
  let undo = [];
  let failed = 0;
  let streak = 0;
  let locked = false;
  for cmd in input {
    let op = cmd[0];
    if op == "undo" {
      if locked {
        locked = false;
        streak = 0;
        continue;
      }
      if len(undo) == 0 {
        failed = failed + 1;
        streak = streak + 1;
        if streak == 3 { locked = true; }
        continue;
      }
      let e = remove(undo, len(undo) - 1);
      let kind = e[0];
      if kind == "open" {
        remove(acc, e[1]);
      } else if kind == "add" {
        acc[e[1]][0] = acc[e[1]][0] - e[2];
      } else if kind == "sub" {
        acc[e[1]][0] = acc[e[1]][0] + e[2];
      } else if kind == "move" {
        acc[e[1]][0] = acc[e[1]][0] + e[3];
        acc[e[2]][0] = acc[e[2]][0] - e[3];
      } else if kind == "frz" {
        acc[e[1]][1] = false;
      } else {
        acc[e[1]][1] = true;
      }
      streak = 0;
      continue;
    }
    if locked { continue; }
    let ok = false;
    let e = null;
    if op == "in" {
      let who = cmd[1];
      if acc[who] == null {
        acc[who] = [0, false];
        e = ["open", who];
      } else {
        e = ["add", who, cmd[2]];
      }
      acc[who][0] = acc[who][0] + cmd[2];
      ok = true;
    } else if op == "out" {
      let who = cmd[1];
      let n = cmd[2];
      if acc[who] != null && !acc[who][1] && acc[who][0] >= n {
        acc[who][0] = acc[who][0] - n;
        e = ["sub", who, n];
        ok = true;
      }
    } else if op == "move" {
      let a = cmd[1];
      let b = cmd[2];
      let n = cmd[3];
      if a != b && acc[a] != null && acc[b] != null && !acc[a][1] && acc[a][0] >= n {
        acc[a][0] = acc[a][0] - n;
        acc[b][0] = acc[b][0] + n;
        e = ["move", a, b, n];
        ok = true;
      }
    } else if op == "freeze" {
      let who = cmd[1];
      if acc[who] != null && !acc[who][1] {
        acc[who][1] = true;
        e = ["frz", who];
        ok = true;
      }
    } else if op == "thaw" {
      let who = cmd[1];
      if acc[who] != null && acc[who][1] {
        acc[who][1] = false;
        e = ["thw", who];
        ok = true;
      }
    }
    if ok {
      streak = 0;
      push(undo, e);
    } else {
      failed = failed + 1;
      streak = streak + 1;
      if streak == 3 { locked = true; }
    }
  }
  let accounts = [];
  for w in sort(keys(acc)) {
    push(accounts, [w, acc[w][0], acc[w][1]]);
  }
  return {"accounts": accounts, "failed": failed, "locked": locked};
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn before(a, b) { return a < b; }
```

### lots
```
fn main(input) {
  let open = [];
  let profit = 0;
  for t in input {
    let side = t[0];
    let q = t[1];
    let p = t[2];
    let rem = q;
    while rem > 0 && len(open) > 0 && ((side == "buy" && open[0][0] < 0) || (side == "sell" && open[0][0] > 0)) {
      let lot = open[0];
      let size = lot[0];
      if size < 0 { size = 0 - size; }
      let m = size;
      if rem < m { m = rem; }
      if side == "buy" {
        profit = profit + m * (lot[1] - p);
      } else {
        profit = profit + m * (p - lot[1]);
      }
      if m == size {
        profit = profit - 1;
        remove(open, 0);
      } else if lot[0] < 0 {
        open[0][0] = lot[0] + m;
      } else {
        open[0][0] = lot[0] - m;
      }
      rem = rem - m;
    }
    if rem > 0 {
      if side == "buy" {
        push(open, [rem, p]);
      } else {
        push(open, [0 - rem, p]);
      }
    }
  }
  return {"profit": profit, "open": open};
}
```

### calc
```
fn main(input) {
  let st = [0, false];
  if len(input) == 0 { return null; }
  let v = expr(input, st);
  if at(input, st) != "" { return null; }
  if st[1] { return null; }
  return v;
}
fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
fn at(s, st) {
  while st[0] < len(s) && s[st[0]] == " " { st[0] = st[0] + 1; }
  if st[0] < len(s) { return s[st[0]]; }
  return "";
}
fn expr(s, st) {
  let v = term(s, st);
  while true {
    let c = at(s, st);
    if c == "+" {
      st[0] = st[0] + 1;
      v = v + term(s, st);
    } else if c == "-" {
      st[0] = st[0] + 1;
      v = v - term(s, st);
    } else {
      return v;
    }
    if v > 1000000 || v < -1000000 {
      st[1] = true;
      return 0;
    }
  }
}
fn term(s, st) {
  let v = unary(s, st);
  while true {
    let c = at(s, st);
    if c == "*" {
      st[0] = st[0] + 1;
      v = v * unary(s, st);
    } else if c == "/" {
      st[0] = st[0] + 1;
      let r = unary(s, st);
      if r == 0 {
        st[1] = true;
        return 0;
      }
      v = v / r;
    } else {
      return v;
    }
    if v > 1000000 || v < -1000000 {
      st[1] = true;
      return 0;
    }
  }
}
fn unary(s, st) {
  if at(s, st) == "-" {
    st[0] = st[0] + 1;
    return 0 - unary(s, st);
  }
  return power(s, st);
}
fn power(s, st) {
  let b = postfix(s, st);
  if at(s, st) == "^" {
    st[0] = st[0] + 1;
    let e = unary(s, st);
    return ipow(b, e, st);
  }
  return b;
}
fn ipow(b, e, st) {
  if e < 0 {
    st[1] = true;
    return 0;
  }
  if e == 0 { return 1; }
  if b == 0 { return 0; }
  if b == 1 { return 1; }
  if b == -1 {
    if e % 2 == 0 { return 1; }
    return -1;
  }
  let r = 1;
  let k = 0;
  while k < e {
    r = r * b;
    if r > 1000000 || r < -1000000 {
      st[1] = true;
      return 0;
    }
    k = k + 1;
  }
  return r;
}
fn postfix(s, st) {
  let v = atom(s, st);
  while at(s, st) == "!" {
    st[0] = st[0] + 1;
    if v < 0 || v > 10 {
      st[1] = true;
      return 0;
    }
    let f = 1;
    let k = 2;
    while k <= v {
      f = f * k;
      k = k + 1;
    }
    if f > 1000000 { st[1] = true; }
    v = f;
  }
  return v;
}
fn atom(s, st) {
  let c = at(s, st);
  if c == "(" {
    st[0] = st[0] + 1;
    let inner = expr(s, st);
    if at(s, st) != ")" {
      st[1] = true;
      return 0;
    }
    st[0] = st[0] + 1;
    return inner;
  }
  if find("0123456789", c) == -1 {
    st[1] = true;
    return 0;
  }
  let v = 0;
  while st[0] < len(s) && find("0123456789", s[st[0]]) != -1 {
    if v <= 1000000 {
      v = v * 10 + find("0123456789", s[st[0]]);
    }
    st[0] = st[0] + 1;
  }
  if v > 1000000 { st[1] = true; }
  return v;
}
```

### sessions
```
fn main(input) {
  let found = [];
  let cur = [];
  for r in input {
    let t = r[0];
    let v = r[1];
    if v == 0 {
      close(found, cur);
      cur = [];
    } else {
      if len(cur) > 0 && t - cur[len(cur) - 1][0] > 10 {
        close(found, cur);
        cur = [];
      }
      push(cur, [t, v]);
    }
  }
  close(found, cur);
  let out = [];
  for s in found {
    if len(out) > 0 {
      let last = out[len(out) - 1];
      if last[2] == s[2] && s[0] - last[1] <= 15 {
        last[1] = s[1];
        continue;
      }
    }
    push(out, [s[0], s[1], s[2]]);
  }
  return out;
}
fn close(found, cur) {
  let n = len(cur);
  if n < 3 { return null; }
  let lo = cur[0][1];
  let hi = cur[0][1];
  let vals = [];
  for r in cur {
    push(vals, r[1]);
    if r[1] < lo { lo = r[1]; }
    if r[1] > hi { hi = r[1]; }
  }
  if hi - lo < 5 { return null; }
  let sv = sort(vals);
  push(found, [cur[0][0], cur[n - 1][0], sv[(n - 1) / 2]]);
  return null;
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn before(a, b) { return a < b; }
```

### book
```
fn main(input) {
  let ord = {};
  let trades = [];
  let seq = 0;
  for msg in input {
    let kind = msg[0];
    if kind == "buy" || kind == "sell" {
      let id = msg[1];
      let p = msg[2];
      let rem = msg[3];
      let want = "sell";
      if kind == "sell" { want = "buy"; }
      while rem > 0 {
        let bid = best(ord, want, p);
        if bid == null { break; }
        let r = ord[bid];
        let m = rem;
        if r[2] < m { m = r[2]; }
        if kind == "buy" {
          push(trades, [id, bid, r[1], m]);
        } else {
          push(trades, [bid, id, r[1], m]);
        }
        r[2] = r[2] - m;
        rem = rem - m;
        if r[2] == 0 { remove(ord, bid); }
      }
      if rem > 0 {
        seq = seq + 1;
        ord[id] = [kind, p, rem, seq];
      }
    } else if kind == "cancel" {
      if ord[msg[1]] != null { remove(ord, msg[1]); }
    } else if kind == "cut" {
      let id = msg[1];
      let q = msg[2];
      let o = ord[id];
      if o != null {
        if q == 0 {
          remove(ord, id);
        } else if q < o[2] {
          o[2] = q;
        } else if q > o[2] {
          o[2] = q;
          seq = seq + 1;
          o[3] = seq;
        }
      }
    }
  }
  let bl = [];
  let al = [];
  for id in ord {
    let o = ord[id];
    if o[0] == "buy" {
      push(bl, [0 - o[1], o[3], id, o[1], o[2]]);
    } else {
      push(al, [o[1], o[3], id, o[1], o[2]]);
    }
  }
  let bids = [];
  for e in sort(bl) { push(bids, [e[2], e[3], e[4]]); }
  let asks = [];
  for e in sort(al) { push(asks, [e[2], e[3], e[4]]); }
  return {"trades": trades, "bids": bids, "asks": asks};
}
fn best(ord, want, p) {
  let bid = null;
  for id in ord {
    let o = ord[id];
    if o[0] == want {
      let ok = true;
      if want == "sell" && o[1] > p { ok = false; }
      if want == "buy" && o[1] < p { ok = false; }
      if ok {
        if bid == null {
          bid = id;
        } else {
          let b = ord[bid];
          if want == "sell" {
            if o[1] < b[1] || o[1] == b[1] && o[3] < b[3] { bid = id; }
          } else {
            if o[1] > b[1] || o[1] == b[1] && o[3] < b[3] { bid = id; }
          }
        }
      }
    }
  }
  return bid;
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn before(a, b) { return a[0] < b[0] || a[0] == b[0] && a[1] < b[1]; }
```

### workdays
```
fn leap(y) { return y % 4 == 0 && y % 100 != 0 || y % 400 == 0; }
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
fn nextDate(dt) {
  let y = dt[0];
  let m = dt[1];
  let d = dt[2];
  if d < monthDays(y, m) { return [y, m, d + 1]; }
  if m < 12 { return [y, m + 1, 1]; }
  return [y + 1, 1, 1];
}
fn prevDate(dt) {
  let y = dt[0];
  let m = dt[1];
  let d = dt[2];
  if d > 1 { return [y, m, d - 1]; }
  if m > 1 { return [y, m - 1, monthDays(y, m - 1)]; }
  return [y - 1, 12, 31];
}
fn dk(dt) { return str(dt[1]) + "/" + str(dt[2]); }
fn working(dt, wd, off) {
  if wd == 0 || wd == 6 { return false; }
  if off[dk(dt)] == true { return false; }
  if wd == 1 && off[dk(prevDate(dt))] == true { return false; }
  if wd == 2 && off[dk(prevDate(dt))] == true && off[dk(prevDate(prevDate(dt)))] == true { return false; }
  return true;
}
fn main(input) {
  let off = {};
  for o in input["off"] {
    off[str(o[0]) + "/" + str(o[1])] = true;
  }
  let f = input["from"];
  let dt = [f[0], f[1], f[2]];
  let wd = dayNumber(f[0], f[1], f[2]) % 7;
  let n = input["add"];
  if n == 0 {
    if working(dt, wd, off) { return dt; }
    n = 1;
  }
  let fwd = n > 0;
  let steps = n;
  if steps < 0 { steps = 0 - steps; }
  let count = 0;
  while count < steps {
    if fwd {
      dt = nextDate(dt);
      wd = (wd + 1) % 7;
    } else {
      dt = prevDate(dt);
      wd = (wd + 6) % 7;
    }
    if working(dt, wd, off) { count = count + 1; }
  }
  return dt;
}
```

### justify
```
fn main(input) {
  let n = input["width"];
  let words = [];
  let w = "";
  for c in input["text"] {
    if c == " " {
      if w != "" {
        push(words, w);
        w = "";
      }
    } else {
      w = w + c;
    }
  }
  if w != "" { push(words, w); }
  let lines = [];
  let line = [];
  let used = 0;
  for x in words {
    let L = len(x);
    if L > n {
      if len(line) > 0 {
        push(lines, fill(line, n, false));
        line = [];
      }
      let r = x;
      while len(r) > n {
        push(lines, slice(r, 0, n - 1) + "-");
        r = slice(r, n - 1, len(r));
      }
      line = [r];
      used = len(r);
    } else if len(line) == 0 {
      line = [x];
      used = L;
    } else if used + 1 + L <= n {
      push(line, x);
      used = used + 1 + L;
    } else {
      push(lines, fill(line, n, false));
      line = [x];
      used = L;
    }
  }
  if len(line) > 0 { push(lines, fill(line, n, true)); }
  return lines;
}
fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
fn rep(c, k) {
  let s = "";
  for i in k { s = s + c; }
  return s;
}
fn fill(words, n, last) {
  let k = len(words);
  let total = 0;
  for w in words { total = total + len(w); }
  if last || k == 1 {
    let s = "";
    for i in k {
      if i > 0 { s = s + " "; }
      s = s + words[i];
    }
    return s + rep(".", n - len(s));
  }
  let gaps = k - 1;
  let spare = n - total;
  let base = spare / gaps;
  let extra = spare % gaps;
  let s = "";
  for i in k {
    s = s + words[i];
    if i < gaps {
      let sp = base;
      if i >= gaps - extra { sp = sp + 1; }
      s = s + rep(" ", sp);
    }
  }
  return s;
}
```

### machine
```
fn main(input) {
  let code = input["code"];
  let inp = input["in"];
  let n = len(code);
  let stack = [];
  let slots = {};
  let calls = [];
  let out = [];
  let ip = 0;
  let pc = 0;
  let steps = 0;
  let end = "ok";
  while pc < n {
    if steps == 200 {
      end = "steps";
      break;
    }
    let ins = code[pc];
    let op = ins;
    let arg = 0;
    if len(ins) == 2 {
      op = ins[0];
      arg = ins[1];
    }
    let m = len(stack);
    let nxt = pc + 1;
    let fail = "";
    if op == "halt" {
      steps = steps + 1;
      break;
    } else if op == "read" {
      if ip < len(inp) {
        push(stack, inp[ip]);
        ip = ip + 1;
      } else {
        push(stack, -1);
      }
    } else if op == "add" || op == "sub" || op == "mul" {
      if m < 2 {
        fail = "stack";
      } else {
        let b = remove(stack, m - 1);
        let a = remove(stack, m - 2);
        if op == "add" {
          push(stack, a + b);
        } else if op == "sub" {
          push(stack, a - b);
        } else {
          push(stack, a * b);
        }
      }
    } else if op == "dup" {
      if m < 1 {
        fail = "stack";
      } else {
        push(stack, stack[m - 1]);
      }
    } else if op == "swap" {
      if m < 2 {
        fail = "stack";
      } else {
        let t = stack[m - 1];
        stack[m - 1] = stack[m - 2];
        stack[m - 2] = t;
      }
    } else if op == "drop" {
      if m < 1 {
        fail = "stack";
      } else {
        remove(stack, m - 1);
      }
    } else if op == "out" {
      if m < 1 {
        fail = "stack";
      } else {
        push(out, remove(stack, m - 1));
      }
    } else if op == "push" {
      push(stack, arg);
    } else if op == "load" {
      let v = slots[arg];
      if v == null { v = 0; }
      push(stack, v);
    } else if op == "store" {
      if m < 1 {
        fail = "stack";
      } else {
        slots[arg] = remove(stack, m - 1);
      }
    } else if op == "jump" {
      if arg < 0 || arg > n {
        fail = "jump";
      } else {
        nxt = arg;
      }
    } else if op == "jz" {
      if m < 1 {
        fail = "stack";
      } else if stack[m - 1] == 0 {
        if arg < 0 || arg > n {
          fail = "jump";
        } else {
          remove(stack, m - 1);
          nxt = arg;
        }
      } else {
        remove(stack, m - 1);
      }
    } else if op == "call" {
      if arg < 0 || arg > n {
        fail = "jump";
      } else {
        push(calls, pc + 1);
        nxt = arg;
      }
    } else if op == "ret" {
      if len(calls) == 0 {
        fail = "return";
      } else {
        nxt = remove(calls, len(calls) - 1);
      }
    }
    if fail != "" {
      end = fail;
      break;
    }
    steps = steps + 1;
    pc = nxt;
  }
  return {"out": out, "end": end, "steps": steps};
}
```

### routes
```
fn keyOf(p, t, f) { return str(len(p)) + ":" + p + "|" + str(t) + "|" + str(f); }
fn better(a, b) {
  if a[0] != b[0] { return a[0] < b[0]; }
  if a[1] != b[1] { return a[1] < b[1]; }
  if a[2] != b[2] { return a[2] < b[2]; }
  let i = 0;
  while i < len(a[5]) && i < len(b[5]) {
    if a[5][i] != b[5][i] { return a[5][i] < b[5][i]; }
    i = i + 1;
  }
  return false;
}
fn offer(best, L, q, cost, tk) {
  let nt = L[2];
  let f = 0;
  if tk {
    nt = nt + 1;
    f = 1;
  }
  let np = [];
  for x in L[5] { push(np, x); }
  push(np, q);
  let cand = [L[0] + cost, L[1] + 1, nt, f, q, np];
  let kk = keyOf(q, nt, f);
  if best[kk] == null || better(cand, best[kk]) {
    best[kk] = cand;
    return true;
  }
  return false;
}
fn main(input) {
  let roads = input["roads"];
  let from = input["from"];
  let to = input["to"];
  let maxT = input["tickets"];
  let dirs = [];
  for r in roads {
    push(dirs, [r[0], r[1], r[2]]);
    push(dirs, [r[1], r[0], r[2]]);
  }
  let best = {};
  best[keyOf(from, 0, 0)] = [0, 0, 0, 0, from, [from]];
  let changed = true;
  while changed {
    changed = false;
    for kk in keys(best) {
      let L = best[kk];
      for d in dirs {
        if d[0] == L[4] {
          if offer(best, L, d[1], d[2], false) { changed = true; }
          if L[3] == 0 && L[2] < maxT {
            if offer(best, L, d[1], d[2] / 2, true) { changed = true; }
          }
        }
      }
    }
  }
  let ans = null;
  for kk in keys(best) {
    let L = best[kk];
    if L[4] == to {
      if ans == null || better(L, ans) { ans = L; }
    }
  }
  if ans == null { return null; }
  return {"cost": ans[0], "path": ans[5], "tickets": ans[2]};
}
```

### crew
```
fn main(input) {
  let jobs = input["jobs"];
  let N = input["crew"];
  let total = len(jobs);
  let takes = {};
  let pending = {};
  let dep = {};
  for j in jobs {
    takes[j["id"]] = j["takes"];
    pending[j["id"]] = len(j["after"]);
    dep[j["id"]] = [];
  }
  for j in jobs {
    for a in j["after"] {
      if dep[a] != null { push(dep[a], j["id"]); }
    }
  }
  let chain = {};
  for j in jobs { chain[j["id"]] = j["takes"]; }
  for pass in total {
    for j in jobs {
      let id = j["id"];
      let mx = 0;
      for d in dep[id] {
        if chain[d] > mx { mx = chain[d]; }
      }
      chain[id] = j["takes"] + mx;
    }
  }
  let free = [];
  for i in N { push(free, 0); }
  let running = [];
  let ready = [];
  for j in jobs {
    if len(j["after"]) == 0 { push(ready, j["id"]); }
  }
  let log = [];
  let done = 0;
  let end = 0;
  let t = 0;
  while true {
    let still = [];
    for r in running {
      if r[0] == t {
        done = done + 1;
        if t > end { end = t; }
        free[r[2]] = t + 1;
        for d in dep[r[1]] {
          pending[d] = pending[d] - 1;
          if pending[d] == 0 { push(ready, d); }
        }
      } else {
        push(still, r);
      }
    }
    running = still;
    let go = true;
    while go {
      go = false;
      let w = -1;
      for i in N {
        if w == -1 && free[i] != -1 && free[i] <= t { w = i; }
      }
      if w != -1 && len(ready) > 0 {
        let bi = 0;
        for i in len(ready) {
          let a = ready[i];
          let b = ready[bi];
          if chain[a] > chain[b] || chain[a] == chain[b] && a < b { bi = i; }
        }
        let id = ready[bi];
        remove(ready, bi);
        push(log, [id, w + 1, t]);
        push(running, [t + takes[id], id, w]);
        free[w] = -1;
        go = true;
      }
    }
    if done == total { break; }
    let nxt = -1;
    for r in running {
      if nxt == -1 || r[0] < nxt { nxt = r[0]; }
    }
    for f in free {
      if f != -1 && f > t && (nxt == -1 || f < nxt) { nxt = f; }
    }
    if nxt == -1 { return null; }
    t = nxt;
  }
  return {"end": end, "log": log};
}
```

### cache
```
fn before(a, b) { return a[0] < b[0]; }
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn purge(store, t) {
  let dead = [];
  for k in store {
    let e = store[k];
    if e[1] != 0 && e[1] <= t { push(dead, k); }
  }
  for k in dead { remove(store, k); }
  return null;
}
fn victim(store) {
  let best = null;
  for k in store {
    let e = store[k];
    if e[2] == false {
      if best == null || e[3] < store[best][3] { best = k; }
    }
  }
  return best;
}
fn main(input) {
  let n = input["room"];
  let steps = input["steps"];
  let store = {};
  let answers = [];
  let pushed = [];
  let i = 0;
  let lastT = 0;
  for st in steps {
    let t = st[0];
    let op = st[1];
    let key = st[2];
    lastT = t;
    purge(store, t);
    if op == "get" {
      if store[key] == null {
        push(answers, null);
      } else {
        let e = store[key];
        push(answers, e[0]);
        e[3] = i;
      }
    } else if op == "set" {
      let expiry = 0;
      if st[4] != 0 { expiry = t + st[4]; }
      if store[key] != null {
        let e = store[key];
        e[0] = st[3];
        e[1] = expiry;
        e[3] = i;
      } else {
        if len(store) >= n {
          let v = victim(store);
          if v != null {
            remove(store, v);
            push(pushed, v);
          }
        }
        if len(store) < n {
          store[key] = [st[3], expiry, false, i];
        }
      }
    } else if op == "pin" {
      if store[key] != null {
        let e = store[key];
        e[2] = !e[2];
      }
    }
    i = i + 1;
  }
  purge(store, lastT);
  let order = [];
  for k in store {
    push(order, [0 - store[k][3], k]);
  }
  let ks = [];
  for e in sort(order) { push(ks, e[1]); }
  return {"answers": answers, "pushed": pushed, "keys": ks};
}
```

### league
```
fn before(a, b) {
  let i = 0;
  while i < 5 {
    if a[i] != b[i] { return a[i] < b[i]; }
    i = i + 1;
  }
  return false;
}
fn sort(xs) {
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn main(input) {
  let st = {};
  let hh = {};
  for g in input {
    let h = g[0];
    let a = g[1];
    let hg = g[2];
    let ag = g[3];
    if st[h] == null {
      st[h] = [0, 0, 0, 0];
      hh[h] = 0;
    }
    if st[a] == null {
      st[a] = [0, 0, 0, 0];
      hh[a] = 0;
    }
    st[h][1] = st[h][1] + hg;
    st[h][2] = st[h][2] + ag;
    st[a][1] = st[a][1] + ag;
    st[a][2] = st[a][2] + hg;
    st[a][3] = st[a][3] + ag;
    if hg > ag {
      st[h][0] = st[h][0] + 3;
    } else if hg < ag {
      st[a][0] = st[a][0] + 3;
    } else {
      st[h][0] = st[h][0] + 1;
      st[a][0] = st[a][0] + 1;
    }
    if ag >= 5 { st[h][0] = st[h][0] - 1; }
    if hg >= 5 { st[a][0] = st[a][0] - 1; }
  }
  for g in input {
    let h = g[0];
    let a = g[1];
    let hg = g[2];
    let ag = g[3];
    if st[h][0] == st[a][0] {
      if hg > ag {
        hh[h] = hh[h] + 3;
      } else if hg < ag {
        hh[a] = hh[a] + 3;
      } else {
        hh[h] = hh[h] + 1;
        hh[a] = hh[a] + 1;
      }
    }
  }
  let recs = [];
  for t in st {
    let s = st[t];
    push(recs, [0 - s[0], 0 - hh[t], 0 - (s[1] - s[2]), 0 - s[3], t, s[0]]);
  }
  let sorted = sort(recs);
  let out = [];
  let place = 0;
  let prev = null;
  let i = 0;
  for r in sorted {
    i = i + 1;
    let same = prev != null && r[0] == prev[0] && r[1] == prev[1] && r[2] == prev[2] && r[3] == prev[3];
    if !same { place = i; }
    push(out, [place, r[4], r[5]]);
    prev = r;
  }
  return out;
}
```