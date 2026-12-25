### podium
```
// rules:
//   add up the points of each name
//   total zero or less: leave the name out
//   order: highest total first; equal totals by name, a to z
// state: total = map from name to sum, empty at the start, changed by every item
// edges: empty input gives []; a total of exactly 0 is left out
// trace: [["b",2],["a",2],["c",1],["c",-1]] -> b 2, a 2, c 0 -> drop c -> [["a",2],["b",2]]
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
// rules:
//   coin, locked: unlock. coin, unlocked: wasted + 1, stays unlocked
//   push, unlocked: inside + 1, then lock. push, locked: nothing changes
//   kick right after a kick: broken, everything after is ignored
//   a single kick changes nothing else; any coin or push between two kicks separates them
// state: open = false; inside = 0; wasted = 0
//   last = the event just before this one, "" at the start, set by every event
// edges: empty input gives zeros and false
// trace: coin (unlocked), coin (wasted 1), push (inside 1, locked), kick, kick (broken)
//   -> in 1, wasted 1, broken true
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
// rules:
//   digits collect into one number, which can be several digits long
//   letter with a number before it: repeat it that many times; 0 drops it
//   letter with no number before it: once
//   text ends in a digit: the answer is null
// state: digits = "" (grows on a digit, back to "" after every letter); out = ""
// edges: empty text gives ""; "0" is a number, not a missing one, so test digits == ""
// trace: "3a2bc" -> 3, a: "aaa" -> 2, b: "aaabb" -> c alone: "aaabbc"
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
