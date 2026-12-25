```js
function run(program, list) {
  const src = Array.from(program);
  let pos = 0;
  const preds = {
    '#': x => x % 2 === 0,
    '$': x => x > 0,
    '%': x => x > 5
  };
  const prims = {
    '+': l => l.map(x => x + 1),
    '*': l => l.map(x => x * 2),
    '-': l => l.map(x => 0 - x),
    '^': l => l.map(x => x * x),
    '~': l => l.slice().reverse(),
    '/': l => l.slice().sort((a, b) => a - b),
    '!': l => l.slice(1)
  };
  function expect(c) {
    if (src[pos] !== c) throw new Error('expected ' + c + ' at ' + pos);
    pos++;
  }
  function pred() {
    const p = preds[src[pos]];
    if (!p) throw new Error('expected a test at ' + pos);
    pos++;
    return p;
  }
  function seq() {
    const steps = [];
    while (pos < src.length && ![',', ')', ']', '}'].includes(src[pos])) {
      steps.push(step());
    }
    return l => steps.reduce((acc, f) => f(acc), l);
  }
  function step() {
    const c = src[pos];
    if (c === '(') {
      // per element: test, then first part if true, second part if false
      pos++;
      const p = pred();
      const a = seq();
      expect(',');
      const b = seq();
      expect(')');
      return l => l.flatMap(x => (p(x) ? a([x]) : b([x])));
    }
    if (c === '[') {
      // both parts get the same list; results are joined
      pos++;
      const a = seq();
      expect(',');
      const b = seq();
      expect(']');
      return l => a(l).concat(b(l));
    }
    if (c === '{') {
      // per element: repeat the body until the test is true
      pos++;
      const p = pred();
      const body = seq();
      expect('}');
      return l => l.flatMap(x => {
        let v = [x];
        let n = 0;
        while (v.length && !p(v[0]) && n < 10000) {
          v = body(v);
          n++;
        }
        return v;
      });
    }
    if (preds[c]) {
      // a bare test keeps the elements that pass
      pos++;
      const p = preds[c];
      return l => l.filter(x => p(x));
    }
    if (prims[c]) {
      pos++;
      return prims[c];
    }
    throw new Error('unknown symbol ' + c + ' at ' + pos);
  }
  const f = seq();
  if (pos !== src.length) throw new Error('unexpected ' + src[pos] + ' at ' + pos);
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
  "#",
  "$",
  "+^",
  "/!",
  "%~",
  "(#*,-)",
  "($+,*)",
  "(%-,^)",
  "($+*,-)",
  "+++",
  "**",
  "!!",
  "+*+*",
  "[~,/]",
  "[-,*]",
  "[!,#]",
  "[+*,~]",
  "(#,+)",
  "{%+}",
  "~*{%+}",
  "(#*,-)/"
]
```