Parts are woven together, and rhythm shows whose they are. An owning mark returns on an even beat through to the end of its text. The beat is the smallest even spacing at which it always returns; if it never returns, the whole text is one bar. The first places after each beat, read bar by bar, form its first part, the second places its second part, and so on. The bar's width therefore shows how many parts there are, and any mark may have any number. Shorter parts wait with rests at the start. Each part, once lifted out, is a text read the same way, with its own beat, to any depth. Plain steps standing before an owner simply happen first.

```js
function run(program, list) {
  const REST = ".";
  const steps = {
    "+": xs => xs.map(x => x + 1),
    "*": xs => xs.map(x => x * 2),
    "-": xs => xs.map(x => 0 - x),
    "^": xs => xs.map(x => x * x),
    "~": xs => xs.slice().reverse(),
    "/": xs => xs.slice().sort((a, b) => a - b),
    "!": xs => xs.slice(1)
  };
  const tests = {
    "%": x => x % 2 === 0,
    "=": x => x > 0,
    "#": x => x > 5
  };
  const JOIN = "&";
  const TURN = ":";

  // Find the beat of the owner at text[0] and lift out its parts.
  function unweave(text) {
    const n = text.length;
    if (n < 2) return [];
    let width = n;
    for (let w = 2; w <= n; w++) {
      if (n % w !== 0) continue;
      let steady = true;
      for (let k = 0; k < n; k += w) {
        if (text[k] !== text[0]) { steady = false; break; }
      }
      if (steady) { width = w; break; }
    }
    const parts = [];
    for (let c = 1; c < width; c++) {
      parts.push(text.filter((_, i) => i % width === c));
    }
    return parts;
  }

  function joinAll(parts, xs) {
    let out = [];
    for (const p of parts) out = out.concat(go(p, xs));
    return out;
  }

  function own(text, xs) {
    const mark = text[0];
    const parts = unweave(text);
    if (mark === JOIN) return joinAll(parts, xs);
    if (mark === TURN) {
      let cur = xs;
      for (const p of parts) cur = go(p, cur);
      return cur;
    }
    const ok = tests[mark];
    // no parts: keep what passes
    if (parts.length === 0) return xs.filter(ok);
    let out = [];
    for (const x of xs) {
      if (parts.length === 1) {
        // one part: do it until the test passes
        let cur = [x];
        let guard = 0;
        while (!cur.every(ok) && guard < 100000 && cur.length < 100000) {
          let next = [];
          for (const v of cur) {
            next = next.concat(ok(v) ? [v] : go(parts[0], [v]));
          }
          cur = next;
          guard++;
        }
        out = out.concat(cur);
      } else if (ok(x)) {
        // several parts: the first is for passers, the others for the rest
        out = out.concat(go(parts[0], [x]));
      } else {
        out = out.concat(joinAll(parts.slice(1), [x]));
      }
    }
    return out;
  }

  function go(text, xs) {
    let cur = xs.slice();
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === REST) continue;
      if (Object.prototype.hasOwnProperty.call(steps, c)) {
        cur = steps[c](cur);
      } else if (c === JOIN || c === TURN ||
                 Object.prototype.hasOwnProperty.call(tests, c)) {
        return own(text.slice(i), cur);
      }
    }
    return cur;
  }

  return go(Array.from(program), list);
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
  "=",
  "+^",
  "/!",
  ":#~",
  "%*-",
  "=+*",
  "#-^",
  "=+.=*-",
  "+++",
  "**",
  "!!",
  "+*+*",
  "&~/",
  "&-*",
  "&!%",
  "&+.&*~",
  "%+",
  "#+",
  "*~#+",
  ":%.:*.:-/",
  "=&.=*.=^+",
  "#.&#.+#-*",
  "&+.&&.&~.&!/",
  "&.*&.&&./&~=",
  "#=#*#+",
  "%=%+%-"
]
```