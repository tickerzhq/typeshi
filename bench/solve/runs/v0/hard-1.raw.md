### bank
```
fn main(input) {
  let bal = {};
  let frozen = {};
  let hist = [];
  let fails = 0;
  let streak = 0;
  let locked = false;
  for cmd in input {
    let op = cmd[0];
    if locked {
      if op == "undo" {
        locked = false;
        streak = 0;
      }
      continue;
    }
    let ok = false;
    if op == "in" {
      let who = cmd[1];
      let n = cmd[2];
      ok = true;
      if bal[who] == null {
        bal[who] = 0;
        push(hist, ["open", who]);
      } else {
        push(hist, ["in", who, n]);
      }
      bal[who] = bal[who] + n;
    } else if op == "out" {
      let who = cmd[1];
      let n = cmd[2];
      if bal[who] != null && frozen[who] != true && bal[who] >= n {
        bal[who] = bal[who] - n;
        push(hist, ["out", who, n]);
        ok = true;
      }
    } else if op == "move" {
      let a = cmd[1];
      let b = cmd[2];
      let n = cmd[3];
      if a != b && bal[a] != null && bal[b] != null && frozen[a] != true && bal[a] >= n {
        bal[a] = bal[a] - n;
        bal[b] = bal[b] + n;
        push(hist, ["move", a, b, n]);
        ok = true;
      }
    } else if op == "freeze" {
      let who = cmd[1];
      if bal[who] != null && frozen[who] != true {
        frozen[who] = true;
        push(hist, ["freeze", who]);
        ok = true;
      }
    } else if op == "thaw" {
      let who = cmd[1];
      if bal[who] != null && frozen[who] == true {
        frozen[who] = false;
        push(hist, ["thaw", who]);
        ok = true;
      }
    } else if op == "undo" {
      if len(hist) > 0 {
        let h = remove(hist, len(hist) - 1);
        ok = true;
        let k = h[0];
        if k == "open" {
          remove(bal, h[1]);
          remove(frozen, h[1]);
        } else if k == "in" {
          bal[h[1]] = bal[h[1]] - h[2];
        } else if k == "out" {
          bal[h[1]] = bal[h[1]] + h[2];
        } else if k == "move" {
          bal[h[1]] = bal[h[1]] + h[3];
          bal[h[2]] = bal[h[2]] - h[3];
        } else if k == "freeze" {
          frozen[h[1]] = false;
        } else {
          frozen[h[1]] = true;
        }
      }
    }
    if ok {
      streak = 0;
    } else {
      fails = fails + 1;
      streak = streak + 1;
      if streak >= 3 {
        locked = true;
      }
    }
  }
  let names = sort(keys(bal));
  let accs = [];
  for who in names {
    push(accs, [who, bal[who], frozen[who] == true]);
  }
  return {"accounts": accs, "failed": fails, "locked": locked};
}
fn before(a, b) { return a < b; }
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
```

### lots
```
fn opposite(q, side) {
  if side == "buy" { return q < 0; }
  return q > 0;
}
fn main(input) {
  let lots = [];
  let profit = 0;
  for t in input {
    let side = t[0];
    let rem = t[1];
    let p = t[2];
    while rem > 0 && len(lots) > 0 && opposite(lots[0][0], side) {
      let lot = lots[0];
      let lq = lot[0];
      if lq < 0 { lq = -lq; }
      let take = rem;
      if lq < take { take = lq; }
      if side == "buy" {
        profit = profit + (lot[1] - p) * take;
      } else {
        profit = profit + (p - lot[1]) * take;
      }
      if take == lq {
        profit = profit - 1;
        remove(lots, 0);
      } else if lot[0] < 0 {
        lot[0] = lot[0] + take;
      } else {
        lot[0] = lot[0] - take;
      }
      rem = rem - take;
    }
    if rem > 0 {
      if side == "buy" {
        push(lots, [rem, p]);
      } else {
        push(lots, [-rem, p]);
      }
    }
  }
  return {"profit": profit, "open": lots};
}
```

### calc
```
fn main(input) {
  let toks = tokenize(input);
  if toks == null { return null; }
  if len(toks) == 0 { return null; }
  let st = [0];
  let v = parseSum(toks, st);
  if v == null { return null; }
  if st[0] != len(toks) { return null; }
  return v;
}
fn find(xs, v) {
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
fn big(v) { return v > 1000000 || v < -1000000; }
fn tokenize(s) {
  let toks = [];
  let n = len(s);
  let i = 0;
  while i < n {
    let c = s[i];
    if c == " " {
      i = i + 1;
      continue;
    }
    if c >= "0" && c <= "9" {
      let v = 0;
      while i < n && s[i] >= "0" && s[i] <= "9" {
        v = v * 10 + int(s[i]);
        if v > 1000000 { return null; }
        i = i + 1;
      }
      push(toks, ["n", v]);
    } else {
      if find("+-*/^!()", c) == -1 { return null; }
      push(toks, ["o", c]);
      i = i + 1;
    }
  }
  return toks;
}
fn kindOp(toks, st, op) {
  let i = st[0];
  if i >= len(toks) { return false; }
  return toks[i][0] == "o" && toks[i][1] == op;
}
fn parseSum(toks, st) {
  let v = parseProd(toks, st);
  if v == null { return null; }
  while kindOp(toks, st, "+") || kindOp(toks, st, "-") {
    let op = toks[st[0]][1];
    st[0] = st[0] + 1;
    let w = parseProd(toks, st);
    if w == null { return null; }
    if op == "+" { v = v + w; } else { v = v - w; }
    if big(v) { return null; }
  }
  return v;
}
fn parseProd(toks, st) {
  let v = parseUnary(toks, st);
  if v == null { return null; }
  while kindOp(toks, st, "*") || kindOp(toks, st, "/") {
    let op = toks[st[0]][1];
    st[0] = st[0] + 1;
    let w = parseUnary(toks, st);
    if w == null { return null; }
    if op == "*" {
      v = v * w;
    } else {
      if w == 0 { return null; }
      v = v / w;
    }
    if big(v) { return null; }
  }
  return v;
}
fn parseUnary(toks, st) {
  if kindOp(toks, st, "-") {
    st[0] = st[0] + 1;
    let v = parseUnary(toks, st);
    if v == null { return null; }
    return -v;
  }
  return parsePower(toks, st);
}
fn parsePower(toks, st) {
  let v = parsePostfix(toks, st);
  if v == null { return null; }
  if kindOp(toks, st, "^") {
    st[0] = st[0] + 1;
    let w = parseUnary(toks, st);
    if w == null { return null; }
    return power(v, w);
  }
  return v;
}
fn parsePostfix(toks, st) {
  let v = parseFactor(toks, st);
  if v == null { return null; }
  while kindOp(toks, st, "!") {
    st[0] = st[0] + 1;
    v = factorial(v);
    if v == null { return null; }
  }
  return v;
}
fn parseFactor(toks, st) {
  let i = st[0];
  if i >= len(toks) { return null; }
  if toks[i][0] == "n" {
    st[0] = i + 1;
    return toks[i][1];
  }
  if kindOp(toks, st, "(") {
    st[0] = i + 1;
    let v = parseSum(toks, st);
    if v == null { return null; }
    if !kindOp(toks, st, ")") { return null; }
    st[0] = st[0] + 1;
    return v;
  }
  return null;
}
fn factorial(n) {
  if n < 0 || n > 10 { return null; }
  let r = 1;
  let i = 2;
  while i <= n {
    r = r * i;
    i = i + 1;
  }
  if big(r) { return null; }
  return r;
}
fn power(a, b) {
  if b < 0 { return null; }
  if b == 0 { return 1; }
  if a == 0 { return 0; }
  if a == 1 { return 1; }
  if a == -1 {
    if b % 2 == 0 { return 1; }
    return -1;
  }
  let r = 1;
  let i = 0;
  while i < b {
    r = r * a;
    if big(r) { return null; }
    i = i + 1;
  }
  return r;
}
```

### sessions
```
fn main(input) {
  let sessions = [];
  let cur = null;
  let prev = 0;
  for r in input {
    if r[1] == 0 {
      cur = null;
      continue;
    }
    if cur == null || r[0] - prev > 10 {
      cur = [];
      push(sessions, cur);
    }
    push(cur, r);
    prev = r[0];
  }
  let res = [];
  for s in sessions {
    if len(s) < 3 { continue; }
    let vals = [];
    for r in s { push(vals, r[1]); }
    let sv = sort(vals);
    if sv[len(sv) - 1] - sv[0] < 5 { continue; }
    let mid = sv[(len(sv) - 1) / 2];
    let item = [s[0][0], s[len(s) - 1][0], mid];
    let n = len(res);
    if n > 0 && res[n - 1][2] == mid && item[0] - res[n - 1][1] <= 15 {
      res[n - 1][1] = item[1];
    } else {
      push(res, item);
    }
  }
  return res;
}
fn before(a, b) { return a < b; }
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
```

### book
```
fn pick(rest, side) {
  let best = -1;
  for i in len(rest) {
    let o = rest[i];
    if o[1] != side { continue; }
    if best == -1 {
      best = i;
      continue;
    }
    let b = rest[best];
    if side == "buy" {
      if o[2] > b[2] || o[2] == b[2] && o[4] < b[4] { best = i; }
    } else {
      if o[2] < b[2] || o[2] == b[2] && o[4] < b[4] { best = i; }
    }
  }
  return best;
}
fn main(input) {
  let rest = [];
  let trades = [];
  let seqn = 0;
  for m in input {
    let kind = m[0];
    if kind == "buy" || kind == "sell" {
      let id = m[1];
      let price = m[2];
      let qty = m[3];
      let isBuy = kind == "buy";
      while qty > 0 {
        let best = -1;
        for i in len(rest) {
          let o = rest[i];
          let cand = false;
          if isBuy {
            cand = o[1] == "sell" && o[2] <= price;
          } else {
            cand = o[1] == "buy" && o[2] >= price;
          }
          if cand {
            if best == -1 {
              best = i;
            } else {
              let b = rest[best];
              if isBuy {
                if o[2] < b[2] || o[2] == b[2] && o[4] < b[4] { best = i; }
              } else {
                if o[2] > b[2] || o[2] == b[2] && o[4] < b[4] { best = i; }
              }
            }
          }
        }
        if best == -1 { break; }
        let o = rest[best];
        let t = qty;
        if o[3] < t { t = o[3]; }
        if isBuy {
          push(trades, [id, o[0], o[2], t]);
        } else {
          push(trades, [o[0], id, o[2], t]);
        }
        qty = qty - t;
        o[3] = o[3] - t;
        if o[3] == 0 { remove(rest, best); }
      }
      if qty > 0 {
        seqn = seqn + 1;
        push(rest, [id, kind, price, qty, seqn]);
      }
    } else if kind == "cancel" || kind == "cut" {
      let id = m[1];
      let idx = -1;
      for i in len(rest) {
        if idx == -1 && rest[i][0] == id { idx = i; }
      }
      if idx != -1 {
        let o = rest[idx];
        let newq = 0;
        if kind == "cut" { newq = m[2]; }
        if kind == "cancel" || newq == 0 {
          remove(rest, idx);
        } else if newq < o[3] {
          o[3] = newq;
        } else if newq > o[3] {
          seqn = seqn + 1;
          o[3] = newq;
          o[4] = seqn;
        }
      }
    }
  }
  let bids = [];
  while true {
    let i = pick(rest, "buy");
    if i == -1 { break; }
    let o = remove(rest, i);
    push(bids, [o[0], o[2], o[3]]);
  }
  let asks = [];
  while true {
    let i = pick(rest, "sell");
    if i == -1 { break; }
    let o = remove(rest, i);
    push(asks, [o[0], o[2], o[3]]);
  }
  return {"trades": trades, "bids": bids, "asks": asks};
}
```

### workdays
```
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
fn fwd(c) {
  c[2] = c[2] + 1;
  if c[2] > monthDays(c[0], c[1]) {
    c[2] = 1;
    c[1] = c[1] + 1;
    if c[1] > 12 {
      c[1] = 1;
      c[0] = c[0] + 1;
    }
  }
  c[3] = (c[3] + 1) % 7;
}
fn back(c) {
  c[2] = c[2] - 1;
  if c[2] == 0 {
    c[1] = c[1] - 1;
    if c[1] == 0 {
      c[1] = 12;
      c[0] = c[0] - 1;
    }
    c[2] = monthDays(c[0], c[1]);
  }
  c[3] = (c[3] + 6) % 7;
}
fn listed(c, offs) {
  return offs[str(c[1]) + "-" + str(c[2])] == true;
}
fn working(c, offs) {
  let w = c[3];
  if w == 0 || w == 6 { return false; }
  if listed(c, offs) { return false; }
  if w == 1 {
    let p = [c[0], c[1], c[2], c[3]];
    back(p);
    if listed(p, offs) { return false; }
  }
  if w == 2 {
    let p = [c[0], c[1], c[2], c[3]];
    back(p);
    let ml = listed(p, offs);
    back(p);
    if ml && listed(p, offs) { return false; }
  }
  return true;
}
fn main(input) {
  let f = input["from"];
  let n = input["add"];
  let offs = {};
  for p in input["off"] {
    offs[str(p[0]) + "-" + str(p[1])] = true;
  }
  let cur = [f[0], f[1], f[2], dayNumber(f[0], f[1], f[2]) % 7];
  if n == 0 {
    while !working(cur, offs) {
      fwd(cur);
    }
  } else if n > 0 {
    let k = 0;
    while k < n {
      fwd(cur);
      if working(cur, offs) { k = k + 1; }
    }
  } else {
    let k = 0;
    while k < -n {
      back(cur);
      if working(cur, offs) { k = k + 1; }
    }
  }
  return [cur[0], cur[1], cur[2]];
}
```

### justify
```
fn split(s, sep) {
  let out = []; let cur = "";
  for c in s {
    if c == sep { push(out, cur); cur = ""; } else { cur = cur + c; }
  }
  push(out, cur);
  return out;
}
fn slice(s, a, b) {
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
fn justify(ws, sum, n, last) {
  let k = len(ws);
  let s = "";
  if last || k == 1 {
    for i in k {
      if i > 0 { s = s + " "; }
      s = s + ws[i];
    }
    while len(s) < n { s = s + "."; }
    return s;
  }
  let g = k - 1;
  let total = n - sum;
  let base = total / g;
  let extra = total % g;
  for i in k {
    s = s + ws[i];
    if i < g {
      let sp = base;
      if i >= g - extra { sp = sp + 1; }
      for j in sp { s = s + " "; }
    }
  }
  return s;
}
fn main(input) {
  let n = input["width"];
  let words = [];
  for w in split(input["text"], " ") {
    if w != "" { push(words, w); }
  }
  let lines = [];
  let cur = [];
  let sum = 0;
  for w in words {
    if len(w) > n {
      if len(cur) > 0 {
        push(lines, justify(cur, sum, n, false));
        cur = [];
        sum = 0;
      }
      let rest = w;
      while len(rest) > n {
        push(lines, slice(rest, 0, n - 1) + "-");
        rest = slice(rest, n - 1, len(rest));
      }
      cur = [rest];
      sum = len(rest);
    } else {
      if len(cur) > 0 && sum + len(w) + len(cur) > n {
        push(lines, justify(cur, sum, n, false));
        cur = [];
        sum = 0;
      }
      push(cur, w);
      sum = sum + len(w);
    }
  }
  if len(cur) > 0 {
    push(lines, justify(cur, sum, n, true));
  }
  return lines;
}
```

### machine
```
fn main(input) {
  let code = input["code"];
  let ins = input["in"];
  let n = len(code);
  let st = [];
  let calls = [];
  let slots = {};
  let out = [];
  let pc = 0;
  let steps = 0;
  let ip = 0;
  let end = "ok";
  while pc < n {
    if steps == 200 {
      end = "steps";
      break;
    }
    let c = code[pc];
    let next = pc + 1;
    let err = "";
    let stop = false;
    if c == "read" {
      if ip < len(ins) {
        push(st, ins[ip]);
        ip = ip + 1;
      } else {
        push(st, -1);
      }
    } else if c == "add" || c == "sub" || c == "mul" {
      if len(st) < 2 {
        err = "stack";
      } else {
        let b = remove(st, len(st) - 1);
        let a = remove(st, len(st) - 1);
        if c == "add" {
          push(st, a + b);
        } else if c == "sub" {
          push(st, a - b);
        } else {
          push(st, a * b);
        }
      }
    } else if c == "dup" {
      if len(st) < 1 {
        err = "stack";
      } else {
        push(st, st[len(st) - 1]);
      }
    } else if c == "swap" {
      if len(st) < 2 {
        err = "stack";
      } else {
        let t = st[len(st) - 1];
        st[len(st) - 1] = st[len(st) - 2];
        st[len(st) - 2] = t;
      }
    } else if c == "drop" {
      if len(st) < 1 {
        err = "stack";
      } else {
        remove(st, len(st) - 1);
      }
    } else if c == "out" {
      if len(st) < 1 {
        err = "stack";
      } else {
        push(out, remove(st, len(st) - 1));
      }
    } else if c == "ret" {
      if len(calls) == 0 {
        err = "return";
      } else {
        next = remove(calls, len(calls) - 1);
      }
    } else if c == "halt" {
      stop = true;
    } else {
      let op = c[0];
      if op == "push" {
        push(st, c[1]);
      } else if op == "jump" {
        let k = c[1];
        if k < 0 || k > n {
          err = "jump";
        } else {
          next = k;
        }
      } else if op == "jz" {
        if len(st) < 1 {
          err = "stack";
        } else if st[len(st) - 1] == 0 {
          let k = c[1];
          if k < 0 || k > n {
            err = "jump";
          } else {
            remove(st, len(st) - 1);
            next = k;
          }
        } else {
          remove(st, len(st) - 1);
        }
      } else if op == "call" {
        let k = c[1];
        if k < 0 || k > n {
          err = "jump";
        } else {
          push(calls, pc + 1);
          next = k;
        }
      } else if op == "load" {
        let v = slots[c[1]];
        if v == null { v = 0; }
        push(st, v);
      } else if op == "store" {
        if len(st) < 1 {
          err = "stack";
        } else {
          slots[c[1]] = remove(st, len(st) - 1);
        }
      }
    }
    if err != "" {
      end = err;
      break;
    }
    steps = steps + 1;
    if stop { break; }
    pc = next;
  }
  return {"out": out, "end": end, "steps": steps};
}
```

### routes
```
fn less(a, b) {
  if a[0] != b[0] { return a[0] < b[0]; }
  if a[1] != b[1] { return a[1] < b[1]; }
  if a[2] != b[2] { return a[2] < b[2]; }
  let i = 0;
  while i < len(a[3]) {
    if a[3][i] != b[3][i] { return a[3][i] < b[3][i]; }
    i = i + 1;
  }
  return false;
}
fn offer(best, s, lab) {
  if best[s] == null || less(lab, best[s]) { best[s] = lab; }
}
fn extend(L, names, v, cost, tk) {
  let p = [];
  for x in L[3] { push(p, x); }
  push(p, names[v]);
  return [L[0] + cost, L[1] + 1, tk, p];
}
fn main(input) {
  let roads = input["roads"];
  let K = input["tickets"];
  let src = input["from"];
  let dst = input["to"];
  let all = [src, dst];
  for r in roads {
    push(all, r[0]);
    push(all, r[1]);
  }
  let names = [];
  let idx = {};
  for nm in all {
    if idx[nm] == null {
      idx[nm] = len(names);
      push(names, nm);
    }
  }
  let N = len(names);
  let adj = [];
  for i in N { push(adj, []); }
  for r in roads {
    let a = idx[r[0]];
    let b = idx[r[1]];
    push(adj[a], [b, r[2]]);
    push(adj[b], [a, r[2]]);
  }
  let M = 2 * (K + 1);
  let S = N * M;
  let best = [];
  let done = [];
  for s in S {
    push(best, null);
    push(done, false);
  }
  best[idx[src] * M] = [0, 0, 0, [src]];
  while true {
    let pick = -1;
    for s in S {
      if best[s] != null && done[s] == false {
        if pick == -1 || less(best[s], best[pick]) { pick = s; }
      }
    }
    if pick == -1 { break; }
    done[pick] = true;
    let L = best[pick];
    let u = pick / M;
    let rem = pick % M;
    let t = rem / 2;
    let lt = rem % 2;
    for e in adj[u] {
      let v = e[0];
      let c = e[1];
      offer(best, v * M + t * 2, extend(L, names, v, c, t));
      if lt == 0 && t < K {
        offer(best, v * M + (t + 1) * 2 + 1, extend(L, names, v, c / 2, t + 1));
      }
    }
  }
  let d = idx[dst];
  let res = null;
  for s in S {
    if best[s] != null && s / M == d {
      if res == null || less(best[s], res) { res = best[s]; }
    }
  }
  if res == null { return null; }
  return {"cost": res[0], "path": res[3], "tickets": res[2]};
}
```

### crew
```
fn main(input) {
  let jobs = input["jobs"];
  let crew = input["crew"];
  let N = len(jobs);
  if N == 0 { return {"end": 0, "log": []}; }
  let ids = [];
  let takes = [];
  let idx = {};
  for i in N {
    push(ids, jobs[i]["id"]);
    push(takes, jobs[i]["takes"]);
    idx[jobs[i]["id"]] = i;
  }
  let pre = [];
  let dep = [];
  for i in N {
    push(pre, []);
    push(dep, []);
  }
  for i in N {
    for a in jobs[i]["after"] {
      if idx[a] == null { return null; }
      push(pre[i], idx[a]);
      push(dep[idx[a]], i);
    }
  }
  let outd = [];
  let bestDep = [];
  let chain = [];
  let q = [];
  for i in N {
    push(outd, len(dep[i]));
    push(bestDep, 0);
    push(chain, 0);
    if len(dep[i]) == 0 { push(q, i); }
  }
  let qh = 0;
  let seen = 0;
  while qh < len(q) {
    let i = q[qh];
    qh = qh + 1;
    seen = seen + 1;
    chain[i] = takes[i] + bestDep[i];
    for p in pre[i] {
      if chain[i] > bestDep[p] { bestDep[p] = chain[i]; }
      outd[p] = outd[p] - 1;
      if outd[p] == 0 { push(q, p); }
    }
  }
  if seen < N { return null; }
  let remaining = [];
  let started = [];
  for i in N {
    push(remaining, len(pre[i]));
    push(started, false);
  }
  let runJob = [];
  let endW = [];
  let freeAt = [];
  for w in crew {
    push(runJob, -1);
    push(endW, 0);
    push(freeAt, 0);
  }
  let log = [];
  let doneCount = 0;
  let t = 0;
  let last = 0;
  while true {
    for w in crew {
      if runJob[w] != -1 && endW[w] == t {
        let j = runJob[w];
        runJob[w] = -1;
        freeAt[w] = t + 1;
        doneCount = doneCount + 1;
        last = t;
        for d in dep[j] {
          remaining[d] = remaining[d] - 1;
        }
      }
    }
    if doneCount == N { break; }
    while true {
      let w = -1;
      for k in crew {
        if w == -1 && runJob[k] == -1 && freeAt[k] <= t { w = k; }
      }
      if w == -1 { break; }
      let j = -1;
      for i in N {
        if !started[i] && remaining[i] == 0 {
          if j == -1 || chain[i] > chain[j] || chain[i] == chain[j] && ids[i] < ids[j] { j = i; }
        }
      }
      if j == -1 { break; }
      started[j] = true;
      runJob[w] = j;
      endW[w] = t + takes[j];
      push(log, [ids[j], w + 1, t]);
    }
    let nxt = -1;
    for w in crew {
      let cand = -1;
      if runJob[w] != -1 {
        cand = endW[w];
      } else if freeAt[w] > t {
        cand = freeAt[w];
      }
      if cand != -1 && (nxt == -1 || cand < nxt) { nxt = cand; }
    }
    if nxt == -1 { return null; }
    t = nxt;
  }
  return {"end": last, "log": log};
}
```

### cache
```
fn main(input) {
  let n = input["room"];
  let store = {};
  let pushed = [];
  let answers = [];
  let counter = 0;
  let now = 0;
  for s in input["steps"] {
    let t = s[0];
    let op = s[1];
    let key = s[2];
    now = t;
    for k in keys(store) {
      let e = store[k][1];
      if e != 0 && e <= t { remove(store, k); }
    }
    if op == "get" {
      if store[key] == null {
        push(answers, null);
      } else {
        push(answers, store[key][0]);
        counter = counter + 1;
        store[key][3] = counter;
      }
    } else if op == "pin" {
      if store[key] != null {
        store[key][2] = !store[key][2];
      }
    } else {
      let expiry = 0;
      if s[4] > 0 { expiry = t + s[4]; }
      if store[key] != null {
        store[key][0] = s[3];
        store[key][1] = expiry;
        counter = counter + 1;
        store[key][3] = counter;
      } else {
        let ok = true;
        if len(store) >= n {
          let victim = null;
          for k in keys(store) {
            if store[k][2] == false {
              if victim == null || store[k][3] < store[victim][3] { victim = k; }
            }
          }
          if victim == null {
            ok = false;
          } else {
            remove(store, victim);
            push(pushed, victim);
          }
        }
        if ok {
          counter = counter + 1;
          store[key] = [s[3], expiry, false, counter];
        }
      }
    }
  }
  let pool = [];
  for k in keys(store) {
    let e = store[k][1];
    if e == 0 || e > now { push(pool, k); }
  }
  let out = [];
  while len(pool) > 0 {
    let bi = 0;
    for i in len(pool) {
      if store[pool[i]][3] > store[pool[bi]][3] { bi = i; }
    }
    push(out, pool[bi]);
    remove(pool, bi);
  }
  return {"answers": answers, "pushed": pushed, "keys": out};
}
```

### league
```
fn before(a, b) {
  if a[1] != b[1] { return a[1] > b[1]; }
  if a[2] != b[2] { return a[2] > b[2]; }
  if a[3] != b[3] { return a[3] > b[3]; }
  if a[4] != b[4] { return a[4] > b[4]; }
  return a[0] < b[0];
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
  let idx = {};
  let names = [];
  for g in input {
    if idx[g[0]] == null {
      idx[g[0]] = len(names);
      push(names, g[0]);
    }
    if idx[g[1]] == null {
      idx[g[1]] = len(names);
      push(names, g[1]);
    }
  }
  let N = len(names);
  let pts = [];
  let gf = [];
  let ga = [];
  let aw = [];
  let mini = [];
  for i in N {
    push(pts, 0);
    push(gf, 0);
    push(ga, 0);
    push(aw, 0);
    push(mini, 0);
  }
  for g in input {
    let h = idx[g[0]];
    let a = idx[g[1]];
    let hg = g[2];
    let ag = g[3];
    gf[h] = gf[h] + hg;
    ga[h] = ga[h] + ag;
    gf[a] = gf[a] + ag;
    ga[a] = ga[a] + hg;
    aw[a] = aw[a] + ag;
    if hg > ag {
      pts[h] = pts[h] + 3;
    } else if hg < ag {
      pts[a] = pts[a] + 3;
    } else {
      pts[h] = pts[h] + 1;
      pts[a] = pts[a] + 1;
    }
    if ag >= 5 { pts[h] = pts[h] - 1; }
    if hg >= 5 { pts[a] = pts[a] - 1; }
  }
  for g in input {
    let h = idx[g[0]];
    let a = idx[g[1]];
    if pts[h] == pts[a] {
      if g[2] > g[3] {
        mini[h] = mini[h] + 3;
      } else if g[2] < g[3] {
        mini[a] = mini[a] + 3;
      } else {
        mini[h] = mini[h] + 1;
        mini[a] = mini[a] + 1;
      }
    }
  }
  let recs = [];
  for i in N {
    push(recs, [names[i], pts[i], mini[i], gf[i] - ga[i], aw[i]]);
  }
  let sorted = sort(recs);
  let out = [];
  let place = 1;
  for i in len(sorted) {
    let r = sorted[i];
    if i > 0 {
      let p = sorted[i - 1];
      if r[1] != p[1] || r[2] != p[2] || r[3] != p[3] || r[4] != p[4] {
        place = i + 1;
      }
    }
    push(out, [place, r[0], r[1]]);
  }
  return out;
}
```