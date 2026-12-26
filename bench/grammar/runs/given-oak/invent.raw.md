Parts are scattered, not stretched, and the reader finds them by rhythm. An owner mark governs the rest of its strand and returns at an even beat. The marks between two returns are dealt out one to each part: the first to part one, the second to part two, and so on. The shortest beat the owner keeps to the strand's end shows how many parts there are, so any owner can have any number. If it never returns, each following mark is a whole part. A part is its marks collected across all beats. It is a strand itself, so an owner inside it keeps its own beat there, at any depth. A do-nothing mark fills turns when a part has nothing to say.

```js
function run(program, list) {
  const IDLE = ".";
  const steps = {
    "+": l => l.map(x => x + 1),
    ":": l => l.map(x => x * 2),
    "-": l => l.map(x => 0 - x),
    "^": l => l.map(x => x * x),
    "~": l => l.slice().reverse(),
    "/": l => l.slice().sort((a, b) => a - b),
    "!": l => l.slice(1),
    "%": l => l.filter(x => x % 2 === 0),
    "*": l => l.filter(x => x > 0),
    "#": l => l.filter(x => x > 5),
    ".": l => l
  };

  // Split an owner's strand into its parts by finding the owner's beat.
  function deal(strand) {
    const n = strand.length;
    let w = 2;
    for (; w < n; w++) {
      let steady = true;
      for (let p = w; p < n; p += w) {
        if (strand[p] !== strand[0]) { steady = false; break; }
      }
      if (steady) break;
    }
    if (w > n) w = n;
    const parts = [];
    for (let c = 1; c < w; c++) {
      const part = [];
      for (let p = c; p < n; p += w) part.push(strand[p]);
      while (part.length && part[part.length - 1] === IDLE) part.pop();
      parts.push(part);
    }
    return parts;
  }

  // The first part that gives anything for this item wins.
  function firstGiving(parts, x) {
    for (let i = 0; i < parts.length; i++) {
      const got = exec(parts[i], [x]);
      if (got.length) return { index: i, got: got };
    }
    return null;
  }

  const owners = {
    // one part after another
    ";": (parts, l) => parts.reduce((acc, p) => exec(p, acc), l),
    // every part gets the whole list, results are joined
    "&": (parts, l) => parts.reduce((acc, p) => acc.concat(exec(p, l)), []),
    // each item goes to the first part that gives something for it
    "?": (parts, l) => {
      let out = [];
      for (const x of l) {
        const r = firstGiving(parts, x);
        if (r) out = out.concat(r.got);
      }
      return out;
    },
    // the same choice, but only the first part leads out; others go round again
    "@": (parts, l) => {
      const out = [];
      for (const item of l) {
        const work = [item];
        let budget = 10000;
        while (work.length) {
          const x = work.pop();
          if (budget-- <= 0) { out.push(x); continue; }
          const r = firstGiving(parts, x);
          if (!r) continue;
          if (r.index === 0) {
            for (const y of r.got) out.push(y);
          } else {
            for (let i = r.got.length - 1; i >= 0; i--) work.push(r.got[i]);
          }
        }
      }
      return out;
    }
  };

  function exec(strand, l) {
    let cur = l;
    for (let i = 0; i < strand.length; i++) {
      const m = strand[i];
      if (Object.prototype.hasOwnProperty.call(owners, m)) {
        const parts = deal(strand.slice(i));
        return parts.length ? owners[m](parts, cur) : cur;
      }
      if (!Object.prototype.hasOwnProperty.call(steps, m)) {
        throw new Error("unknown mark: " + m);
      }
      cur = steps[m](cur);
    }
    return cur;
  }

  return exec(Array.from(program), list.slice()).slice();
}
```

```json
[
  "+",
  ":",
  "-",
  "~",
  "/",
  "%",
  "*",
  "+^",
  "/!",
  "#~",
  "?%-?:.",
  "?*:?+.",
  "?#^?-.",
  "?*-?+.?:.",
  "+++",
  "::",
  "!!",
  ";++;::",
  "&~/",
  "&-:",
  "&!%",
  "&+~&:.",
  "?%+",
  "@#+",
  "~:@#+",
  ";?/;%.;-.;?.;:.",
  "?*+?&.?:.?^.",
  "?#&?-+?.:",
  "&++/&~..",
  "&~:*&./:",
  "@#*+@.:.",
  "?%*-?.++"
]
```