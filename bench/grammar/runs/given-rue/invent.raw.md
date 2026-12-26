Parts are woven together, never written in one piece. A weaving mark sets a beat: the distance to its next return is the length of a bar. Each place after the beat belongs to one voice, so a part is whatever stands at the same place in bar after bar. The bar's width shows how many parts there are. The weave lasts while the mark keeps returning on time, and the first missed beat is simply the next step. If the mark never returns, the rest is one bar. A resting symbol fills idle places. Each voice, once gathered, is itself a program and may contain weaves with their own beat. An inner weave using the same mark starts after its voice's first place.

```js
function run(program, list) {
  const steps = {
    '+': l => l.map(x => x + 1),
    '*': l => l.map(x => x * 2),
    '-': l => l.map(x => 0 - x),
    '^': l => l.map(x => x * x),
    '~': l => l.slice().reverse(),
    '/': l => l.slice().sort((a, b) => a - b),
    '!': l => l.slice(1),
    '%': l => l.filter(x => x % 2 === 0),
    '=': l => l.filter(x => x > 0),
    '#': l => l.filter(x => x > 5),
    '.': l => l.slice()
  };
  const weaves = '&?@';

  function parse(s) {
    const nodes = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (!weaves.includes(c)) {
        if (steps[c]) nodes.push(steps[c]);
        i++;
        continue;
      }
      const next = s.indexOf(c, i + 1);
      const width = next < 0 ? s.length - i : next - i;
      const voices = [];
      for (let v = 1; v < width; v++) voices.push([]);
      let k = i;
      while (k < s.length && s[k] === c) {
        for (let v = 1; v < width; v++) {
          if (k + v < s.length) voices[v - 1].push(s[k + v]);
        }
        k += width;
      }
      i = Math.min(k, s.length);
      nodes.push(weave(c, voices.map(parse)));
    }
    return nodes;
  }

  function exec(nodes, l) {
    let cur = l;
    for (const f of nodes) cur = f(cur);
    return cur;
  }

  // An element goes to the first voice whose opening step keeps it.
  function route(voices, x) {
    for (let v = 0; v < voices.length; v++) {
      const kept = exec(voices[v].slice(0, 1), [x]);
      if (kept.length) return { v: v, out: exec(voices[v].slice(1), kept) };
    }
    return null;
  }

  function weave(c, voices) {
    if (c === '&') {
      return l => {
        let out = [];
        for (const v of voices) out = out.concat(exec(v, l));
        return out;
      };
    }
    if (c === '?') {
      return l => {
        let out = [];
        for (const x of l) {
          const r = route(voices, x);
          if (r) out = out.concat(r.out);
        }
        return out;
      };
    }
    // '@': like '?', but only the first voice lets an element go;
    // every other voice sends it round again.
    return l => {
      let out = [];
      for (const x of l) {
        let pending = [x];
        let fuel = 10000;
        while (pending.length && fuel-- > 0) {
          const y = pending.shift();
          const r = route(voices, y);
          if (!r) continue;
          if (r.v === 0) out = out.concat(r.out);
          else pending = r.out.concat(pending);
        }
      }
      return out;
    };
  }

  return exec(parse(Array.from(program)), list.slice());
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
  "#~",
  "?%.?*-",
  "?=.?+*",
  "?#.?-^",
  "?=.?+-?*.",
  "+++",
  "**",
  "!!",
  "+*+*",
  "&~/",
  "&-*",
  "&!%",
  "&+~&*.",
  "?%.?.+",
  "@#.@.+",
  "*@#.@.+~",
  "?%.?*-/",
  "?=.?&+?*.?^.",
  "?#.?-&?.+?.*",
  "&++/&~!.",
  "&~*&.&&./&.=",
  "@#=.@.*+",
  "@%=.@.+-"
]
```