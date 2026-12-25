```js
function run(program, list) {
  // Every mark has a weight: the number of "." written right after it.
  // A mark owns all the lighter marks that follow it, up to the next mark
  // that is as heavy or heavier. Any mark may own any number of parts.
  //   plain step : do it, then do the owned parts in order
  //   &          : give the input to every owned part, join the results
  //   ?          : each number takes the first owned part that yields something
  //                (unchanged if none does)
  //   @          : like ?, but again and again until nothing changes
  const steps = {
    "+": l => l.map(x => x + 1),
    "*": l => l.map(x => x * 2),
    "~": l => l.map(x => 0 - x),
    "=": l => l.map(x => x * x),
    "%": l => l.slice().reverse(),
    "^": l => l.slice().sort((a, b) => a - b),
    "-": l => l.slice(1),
    ":": l => l.filter(x => x % 2 === 0),
    "$": l => l.filter(x => x > 0),
    "#": l => l.filter(x => x > 5)
  };

  const root = { mark: "", weight: Infinity, parts: [] };
  const items = [];
  for (const c of Array.from(program)) {
    if (c === ".") {
      if (items.length) items[items.length - 1].weight++;
    } else {
      items.push({ mark: c, weight: 0, parts: [] });
    }
  }
  const stack = [root];
  for (const item of items) {
    while (stack[stack.length - 1].weight <= item.weight) stack.pop();
    stack[stack.length - 1].parts.push(item);
    stack.push(item);
  }

  function sequence(parts, l) {
    let cur = l;
    for (const p of parts) cur = exec(p, cur);
    return cur;
  }

  function choose(parts, x) {
    for (const p of parts) {
      const r = exec(p, [x]);
      if (r.length > 0) return r;
    }
    return [x];
  }

  function settle(parts, x) {
    let cur = [x];
    for (let i = 0; i < 100000; i++) {
      const next = [];
      for (const y of cur) for (const z of choose(parts, y)) next.push(z);
      if (next.length === cur.length && next.every((v, k) => v === cur[k])) return cur;
      cur = next;
      if (cur.length > 10000) return cur;
    }
    return cur;
  }

  function exec(node, l) {
    const out = [];
    if (node.mark === "&") {
      for (const p of node.parts) for (const v of exec(p, l)) out.push(v);
      return out;
    }
    if (node.mark === "?") {
      for (const x of l) for (const v of choose(node.parts, x)) out.push(v);
      return out;
    }
    if (node.mark === "@") {
      for (const x of l) for (const v of settle(node.parts, x)) out.push(v);
      return out;
    }
    const f = steps[node.mark];
    if (!f) throw new Error("unknown mark: " + node.mark);
    return sequence(node.parts, f(l));
  }

  return sequence(root.parts, list.slice());
}
```

```json
[
  "+",
  "*",
  "~",
  "%",
  "^",
  ":",
  "$",
  "+=",
  "^-",
  "#%",
  "?..:.*~.",
  "?..$.+*.",
  "?..#.~=.",
  "?..$.+*~.",
  "+++",
  "**",
  "--",
  "+*+*",
  "&.%^",
  "&.~*",
  "&.-:",
  "&..+.*%.",
  "?.:+",
  "@.#+",
  "%*@.#+",
  "?..:.*~.^.."
]
```