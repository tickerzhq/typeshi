```js
function run(program, list) {
  const symbols = Array.from(program);
  let pos = 0;

  // Parts that stand alone: each turns a list into a list.
  const plain = {
    "+": (l) => l.map((x) => x + 1),
    "*": (l) => l.map((x) => x * 2),
    "-": (l) => l.map((x) => 0 - x),
    "^": (l) => l.map((x) => x * x),
    "#": (l) => l.map(() => 6),
    "_": (l) => l.slice(),
    "~": (l) => l.slice().reverse(),
    "%": (l) => l.slice().sort((a, b) => a - b),
    "!": (l) => l.slice(1),
    "=": (l) => l.filter((x) => x % 2 === 0),
    "$": (l) => l.filter((x) => x > 0),
    "£": (l) => l.filter((x) => x > 5)
  };

  // Every symbol is followed by a fixed number of parts, so extent is always plain.
  function part() {
    if (pos >= symbols.length) throw new Error("program ends too early");
    const s = symbols[pos++];

    if (Object.prototype.hasOwnProperty.call(plain, s)) return plain[s];

    if (s === "&") { // first part, then second part
      const a = part();
      const b = part();
      return (l) => b(a(l));
    }
    if (s === "@") { // both parts on the same input, results joined
      const a = part();
      const b = part();
      return (l) => a(l).concat(b(l));
    }
    if (s === "?") { // per item: if the test part keeps it, second part, else third
      const test = part();
      const yes = part();
      const no = part();
      return (l) => {
        const out = [];
        for (const x of l) {
          const r = test([x]).length > 0 ? yes([x]) : no([x]);
          for (const y of r) out.push(y);
        }
        return out;
      };
    }
    if (s === ":") { // part done twice
      const a = part();
      return (l) => a(a(l));
    }
    if (s === "∴") { // part done three times
      const a = part();
      return (l) => a(a(a(l)));
    }
    throw new Error("unknown symbol: " + s);
  }

  const steps = [];
  while (pos < symbols.length) steps.push(part());

  let result = list.slice();
  for (const step of steps) result = step(result);
  return result;
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "%",
  "=",
  "$",
  "&+^",
  "&%!",
  "&~£",
  "?=*-",
  "?$+*",
  "?£-^",
  "?$&+*-",
  "∴+",
  ":*",
  ":!",
  ":&+*",
  "@~%",
  "@-*",
  "@!=",
  "@&+*~",
  "?=_+",
  "?£_#",
  "&~&*?£_#",
  "&?=*-%"
]
```