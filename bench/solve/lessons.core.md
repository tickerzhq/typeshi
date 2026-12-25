### podium
```
fn main(input) {
  let total = {};
  for row in input {
    if total[row[0]] == null { total[row[0]] = 0; }
    total[row[0]] = total[row[0]] + row[1];
  }
  let out = [];
  for name in total {
    if total[name] > 0 {
      push(out, [name, total[name]]);
      let i = len(out) - 1;
      while i > 0 && before(out[i], out[i - 1]) {
        let t = out[i];
        out[i] = out[i - 1];
        out[i - 1] = t;
        i = i - 1;
      }
    }
  }
  return out;
}
fn before(a, b) { return a[1] > b[1] || a[1] == b[1] && a[0] < b[0]; }
```

### gate
```
fn main(input) {
  let open = false; let inside = 0; let wasted = 0; let last = "";
  for x in input {
    if x == "coin" {
      if open { wasted = wasted + 1; }
      open = true;
    } else if x == "push" {
      if open { inside = inside + 1; }
      open = false;
    } else if last == "kick" {
      return {"in": inside, "wasted": wasted, "broken": true};
    }
    last = x;
  }
  return {"in": inside, "wasted": wasted, "broken": false};
}
```

### unpack
```
fn main(input) {
  let digits = ""; let out = "";
  for c in input {
    if c >= "0" && c <= "9" { digits = digits + c; continue; }
    let n = 1;
    if digits != "" { n = int(digits); }
    for i in n { out = out + c; }
    digits = "";
  }
  if digits != "" { return null; }
  return out;
}
```
