```js
function run(program, list) {
  // Every action wears a dress: the run of . and : written just before it.
  // An action owns the following actions whose dress is longer than its own.
  // Neighbours in the same dress form one part; a change of dress starts another.
  // Actions in one part are done in order.
  const acts = {
    "+": l => l.map(x => x + 1),
    "*": l => l.map(x => x * 2),
    "-": l => l.map(x => 0 - x),
    "^": l => l.map(x => x * x),
    "~": l => l.slice().reverse(),
    "/": l => l.slice().sort((a, b) => a - b),
    "!": l => l.slice(1),
    "=": l => l.slice()
  };
  const tests = {
    "%": x => x % 2 === 0,
    "$": x => x > 0,
    "#": x => x > 5
  };
  const items = [];
  let dress = "";
  for (const c of program) {
    if (c === "." || c === ":") {
      dress += c;
    } else if (c === "@" || acts[c] || tests[c]) {
      items.push({ mark: c, dress: dress });
      dress = "";
    } else {
      throw new Error("unknown mark " + c);
    }
  }

  function build(seq, depth) {
    const out = [];
    let i = 0;
    while (i < seq.length) {
      let mark = "=";
      if (seq[i].dress.length <= depth) {
        mark = seq[i].mark;
        i++;
      }
      const groups = [];
      let last = null;
      while (i < seq.length && seq[i].dress.length > depth) {
        const c = seq[i].dress[depth];
        if (c !== last) {
          groups.push([]);
          last = c;
        }
        groups[groups.length - 1].push(seq[i]);
        i++;
      }
      out.push({ mark: mark, parts: groups.map(g => build(g, depth + 1)) });
    }
    return out;
  }

  function exec(steps, input) {
    let l = input.slice();
    let tally = 0;
    for (const s of steps) {
      const parts = s.parts;
      if (s.mark === "@") {
        // adjacent repeat marks count the rounds
        tally++;
        if (parts.length) {
          for (let k = 0; k < tally; k++) {
            for (const p of parts) l = exec(p, l);
          }
          tally = 0;
        }
        continue;
      }
      tally = 0;
      const test = tests[s.mark];
      if (test) {
        if (parts.length === 0) {
          // no parts: keep what passes
          l = l.filter(test);
        } else if (parts.length === 1) {
          // one part: do it to each number until it passes
          const res = [];
          for (const x of l) {
            let cur = [x];
            let n = 0;
            while (n < 1000 && cur.length < 10000 && !cur.every(test)) {
              cur = exec(parts[0], cur);
              n++;
            }
            for (const y of cur) res.push(y);
          }
          l = res;
        } else {
          // more parts: first if it passes, otherwise the rest
          const res = [];
          for (const x of l) {
            let cur = [x];
            if (test(x)) {
              cur = exec(parts[0], cur);
            } else {
              for (let k = 1; k < parts.length; k++) cur = exec(parts[k], cur);
            }
            for (const y of cur) res.push(y);
          }
          l = res;
        }
      } else {
        l = acts[s.mark](l);
        if (parts.length) {
          // each part gets the result; what they give is joined
          const res = [];
          for (const p of parts) {
            for (const y of exec(p, l)) res.push(y);
          }
          l = res;
        }
      }
    }
    return l;
  }

  return exec(build(items, 0), list);
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "/",
  "%",
  "$",
  "+^",
  "/!",
  "~#",
  "%.*:-",
  "$.+:*",
  "#.-:^",
  "$.+.*:-",
  "@@@.+",
  "@@.*",
  "@@.!",
  "@@.+.*",
  "=.~:/",
  "=.-:*",
  "=.!:%",
  "=.+.*:~",
  "%.=:+",
  "#.+",
  "~#.*:*:#:.+",
  "%.*:-/"
]
```