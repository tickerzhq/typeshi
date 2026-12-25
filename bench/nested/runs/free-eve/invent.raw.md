```js
function run(program, list) {
  const MAX = 999999999, CAP = 40;
  const fix = (l) => l.slice(0, CAP).map((x) => Math.max(-MAX, Math.min(MAX, x)) || 0);
  const atoms = {
    "+": (l) => l.map((x) => x + 1),
    "*": (l) => l.map((x) => x * 2),
    "/": (l) => l.map((x) => Math.floor(x / 2)),
    "~": (l) => l.slice().reverse(),
    "^": (l) => l.slice().sort((a, b) => a - b),
    "_": (l) => l.slice(1),
    "=": (l) => l.filter((x, i) => l.indexOf(x) === i),
    "&": (l) => l.concat(l),
    "#": (l) => { let s = 0; return l.map((x) => (s += x)); },
    "$": (l) => [l.reduce((a, b) => a + b, 0)],
    "@": (l) => l.slice(1).concat(l.slice(0, 1))
  };
  const tests = {
    "?": (l) => l.length > 0 && Math.abs(l[0]) % 2 === 1,
    "!": (l) => l.length > 0 && l[0] > l[l.length - 1]
  };
  const src = Array.from(program);
  let pos = 0;
  const expect = (c) => {
    if (src[pos] !== c) throw new Error("malformed program");
    pos++;
  };
  // Parses a sequence of parts, stopping at a closer, a divider or the end.
  const parse = () => {
    const parts = [];
    while (pos < src.length && !")}|]".includes(src[pos])) {
      const c = src[pos++];
      if (Object.prototype.hasOwnProperty.call(atoms, c)) {
        parts.push(atoms[c]);
      } else if (c === "(") {
        const body = parse();
        expect(")");
        parts.push((l) => {
          let out = [];
          for (const x of l) out = out.concat(body([x]));
          return out;
        });
      } else if (c === "{") {
        const body = parse();
        expect("}");
        parts.push((l) => {
          const n = l.length;
          let cur = l;
          for (let i = 0; i < n; i++) cur = body(cur);
          return cur;
        });
      } else if (Object.prototype.hasOwnProperty.call(tests, c)) {
        const test = tests[c];
        const yes = parse();
        expect("|");
        const no = parse();
        expect("]");
        parts.push((l) => (test(l) ? yes(l) : no(l)));
      } else {
        throw new Error("unknown symbol");
      }
    }
    return (l) => {
      let cur = l;
      for (const p of parts) cur = fix(p(cur));
      return cur;
    };
  };
  const main = parse();
  if (pos !== src.length) throw new Error("malformed program");
  return main(fix(list));
}
```

```json
[
  "+",
  "*",
  "/",
  "~",
  "^",
  "_",
  "=",
  "&",
  "#",
  "$",
  "@",
  "^~_",
  "#*+",
  "(&)",
  "(&#)",
  "~(&#@)",
  "{+}",
  "{#}",
  "_{*+}",
  "{$&}",
  "?+|*]",
  "?_|~]",
  "@?^|]",
  "!~|+]",
  "!_|&]",
  "!|#]*"
]
```

```json
[
  "(?|_])",
  "(?_|/])",
  "{?+|/]}",
  "{!~|+]}",
  "?{+}|~]",
  "!{*}|^]",
  "?!~|_]|$]",
  "{(?*+|/])}",
  "{@?+|]}",
  "(?&#|+])",
  "!{#}|(&)]",
  "{!_|@]}",
  "^(&#)=",
  "{+}#~",
  "=^~{*}",
  "#(&+#)@"
]
```