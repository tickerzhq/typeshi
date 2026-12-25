```js
function run(program, list) {
  const s = Array.from(program);
  let i = 0;
  const preds = {
    '%': x => x % 2 === 0,
    '>': x => x > 0,
    '!': x => x > 5
  };
  const ops = {
    '+': l => l.map(x => x + 1),
    '*': l => l.map(x => x * 2),
    '-': l => l.map(x => 0 - x),
    '^': l => l.map(x => x * x),
    '~': l => l.slice().reverse(),
    '/': l => l.slice().sort((a, b) => a - b),
    '<': l => l.slice(1)
  };
  function pred() {
    const p = preds[s[i++]];
    if (!p) throw new Error('condition expected');
    return p;
  }
  function expect(c) {
    if (s[i++] !== c) throw new Error('expected ' + c);
  }
  function seq() {
    const parts = [];
    while (i < s.length && !';|])}'.includes(s[i])) parts.push(item());
    return l => parts.reduce((acc, f) => f(acc), l);
  }
  function item() {
    const c = s[i++];
    if (ops[c]) return ops[c];
    if (c === '?') {
      const p = pred();
      return l => l.filter(x => p(x));
    }
    if (c === '[') {
      const a = seq();
      expect(';');
      const b = seq();
      expect(']');
      return l => a(l).concat(b(l));
    }
    if (c === '{') {
      const p = pred();
      const a = seq();
      expect('|');
      const b = seq();
      expect('}');
      return l => l.flatMap(x => (p(x) ? a([x]) : b([x])));
    }
    if (c === '(') {
      const p = pred();
      const body = seq();
      expect(')');
      const go = (x, n) =>
        p(x) || n >= 1000 ? [x] : body([x]).flatMap(y => go(y, n + 1));
      return l => l.flatMap(x => go(x, 0));
    }
    throw new Error('unknown symbol ' + c);
  }
  const f = seq();
  if (i < s.length) throw new Error('unexpected ' + s[i]);
  return f(list.slice());
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "/",
  "?%",
  "?>",
  "+^",
  "/<",
  "~?!",
  "{%*|-}",
  "{>+|*}",
  "{!-|^}",
  "{>+*|-}",
  "+++",
  "**",
  "<<",
  "+*+*",
  "[~;/]",
  "[-;*]",
  "[<;?%]",
  "[+*;~]",
  "{%|+}",
  "(!+)",
  "~*(!+)",
  "{%*|-}/"
]
```