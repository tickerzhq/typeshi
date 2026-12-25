```js
function run(program, list) {
  const src = Array.from(program);
  const CAP = 5000, LIM = 999999999, TURNS = 1000;
  const ATOMS = "+*-~^/!$#%'@";
  let pos = 0;

  function expect(c) {
    if (src[pos] !== c) throw new Error("expected " + c + " at " + pos);
    pos++;
  }
  function parse(stops) {
    const out = [];
    while (pos < src.length && !stops.includes(src[pos])) {
      const c = src[pos++];
      if (c === "[") {
        const body = parse("]");
        expect("]");
        out.push({ k: "each", body });
      } else if (c === "{") {
        const body = parse("}");
        expect("}");
        out.push({ k: "hold", body });
      } else if (c === "<") {
        const body = parse(">");
        expect(">");
        out.push({ k: "times", body });
      } else if (c === "(") {
        const test = parse("?");
        expect("?");
        const yes = parse(":");
        expect(":");
        const no = parse(")");
        expect(")");
        out.push({ k: "if", test, yes, no });
      } else if (ATOMS.includes(c)) {
        out.push({ k: c });
      } else {
        throw new Error("unexpected " + c);
      }
    }
    return out;
  }

  const clamp = v => Math.max(-LIM, Math.min(LIM, v));

  function step(n, x) {
    switch (n.k) {
      case "+": return x.map(v => clamp(v + 1));
      case "*": return x.map(v => clamp(v * 2));
      case "-": return x.map(v => 0 - v);
      case "~": return x.slice().reverse();
      case "^": return x.slice().sort((a, b) => a - b);
      case "/": return x.slice(1);
      case "!": return x.slice(0, 1);
      case "$": return [clamp(x.reduce((a, b) => a + b, 0))];
      case "#": return [x.length];
      case "%": return x.map(v => ((v % 2) + 2) % 2);
      case "'": return x.slice(1).map((v, i) => clamp(v - x[i]));
      case "@": {
        const out = [];
        for (const v of x) {
          for (let i = 1; i <= v && out.length < CAP; i++) out.push(i);
        }
        return out;
      }
      case "each": {
        const out = [];
        for (const v of x) {
          for (const w of exec(n.body, [v])) {
            if (out.length < CAP) out.push(w);
          }
          if (out.length >= CAP) break;
        }
        return out;
      }
      case "hold":
        return x.concat(exec(n.body, x)).slice(0, CAP);
      case "times": {
        if (x.length === 0) return [];
        const count = Math.min(TURNS, x[0]);
        let rest = x.slice(1);
        for (let i = 0; i < count && rest.length > 0; i++) rest = exec(n.body, rest);
        return rest;
      }
      case "if": {
        const t = exec(n.test, x);
        return exec(t.length > 0 && t[0] > 0 ? n.yes : n.no, x);
      }
    }
    throw new Error("unknown part");
  }
  function exec(nodes, x) {
    for (const n of nodes) x = step(n, x);
    return x;
  }

  const tree = parse("");
  if (pos !== src.length) throw new Error("trailing symbols");
  return exec(tree, list.map(clamp)).slice(0, 40);
}
```

```json
[
  "+",
  "*",
  "~",
  "/",
  "$",
  "@",
  "'",
  "-^",
  "^!",
  "%$",
  "#*",
  "[@$]",
  "[@~]",
  "[@#+]",
  "{+}",
  "{~}",
  "{$}~",
  "{}/",
  "(%?*:+)",
  "(-?~:/)",
  "(?^:-)",
  "('?$:#)",
  "(/?:~)",
  "<+>",
  "</>",
  "<~/>"
]
```

```json
[
  "[(%?*:+)]",
  "[(-?-:)]",
  "[(?:/)]",
  "[(%?/:)]",
  "[{}<*>]",
  "[{+}]",
  "<(%?+:*)>",
  "[@@$]",
  "[@~(%?$:#)]",
  "[(?:/)]$",
  "('?[@$]:~)",
  "(%?<+>:^)",
  "{#}~<+>",
  "~/{~}",
  "<{+}>",
  "<[(?+:/)]>"
]
```