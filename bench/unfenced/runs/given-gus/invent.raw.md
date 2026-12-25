```js
function run(program, list) {
  // Prefix notation: every mark takes a fixed number of parts after it.
  const marks = Array.from(program);
  let pos = 0;

  const each = f => xs => xs.map(f);
  const keep = f => xs => xs.filter(f);

  const basic = {
    '+': each(x => x + 1),
    '*': each(x => x * 2),
    '-': each(x => 0 - x),
    '^': each(x => x * x),
    '=': keep(x => x % 2 === 0),
    '$': keep(x => x > 0),
    '#': keep(x => x > 5),
    '~': xs => xs.slice().reverse(),
    '%': xs => xs.slice().sort((a, b) => a - b),
    '!': xs => xs.slice(1)
  };

  function perItem(xs, f) {
    const out = [];
    for (const x of xs) {
      for (const y of f(x)) out.push(y);
    }
    return out;
  }

  function part() {
    if (pos >= marks.length) return xs => xs.slice();
    const m = marks[pos++];

    if (Object.prototype.hasOwnProperty.call(basic, m)) return basic[m];

    if (m === '.') { // first part, then second part
      const a = part();
      const b = part();
      return xs => b(a(xs));
    }
    if (m === '_') { // both parts on the same input, results joined
      const a = part();
      const b = part();
      return xs => a(xs).concat(b(xs));
    }
    if (m === '?') { // per item: test, part if it passes, part if not
      const t = part();
      const a = part();
      const b = part();
      return xs => perItem(xs, x => (t([x]).length > 0 ? a([x]) : b([x])));
    }
    if (m === '@') { // per item: until the test passes, do the part
      const t = part();
      const a = part();
      return xs => perItem(xs, x => {
        let cur = [x];
        let guard = 0;
        while (cur.length > 0 && cur.length < 10000 &&
               t(cur).length === 0 && guard < 10000) {
          cur = a(cur);
          guard++;
        }
        return cur;
      });
    }
    if (m === '&') { // a run of n marks: do the next part n times
      let n = 1;
      while (pos < marks.length && marks[pos] === '&') {
        n++;
        pos++;
      }
      const a = part();
      return xs => {
        let cur = xs;
        for (let i = 0; i < n; i++) cur = a(cur);
        return cur;
      };
    }
    throw new Error('Unknown mark: ' + m);
  }

  const steps = [];
  while (pos < marks.length) steps.push(part());

  let result = list.slice();
  for (const s of steps) result = s(result);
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
  ".+^",
  ".%!",
  ".~#",
  "?=*-",
  "?$+*",
  "?#-^",
  "?$.+*-",
  "&&&+",
  "&&*",
  "&&!",
  "&&.+*",
  "_~%",
  "_-*",
  "_!=",
  "_.+*~",
  "@=+",
  "@#+",
  ".~.*@#+",
  ".?=*-%"
]
```