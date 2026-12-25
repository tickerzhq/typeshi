```js
function run(program, list) {
  const STRESS = '^';
  const steps = {
    '+': v => v.map(x => x + 1),
    '*': v => v.map(x => x * 2),
    '-': v => v.map(x => 0 - x),
    '#': v => v.map(x => x * x),
    '~': v => v.slice().reverse(),
    '$': v => v.slice().sort((a, b) => a - b),
    '/': v => v.slice(1),
    ':': v => v.filter((x, i) => i % 2 === 1),
    '!': v => v.filter(x => x > 0),
    '=': v => v.filter(x => x > 5),
    '%': v => v.filter(x => x % 2 === 0)
  };
  // Marks that are sounded once before each of their parts.
  const tolls = {
    // join: every part works on the same list, results are put end to end
    '&': (parts, v) => {
      let out = [];
      for (const p of parts) out = out.concat(exec(p, v));
      return out;
    },
    // choose, item by item: test, action, test, action, ..., otherwise
    '?': (parts, v) => {
      let out = [];
      for (const x of v) {
        let result = null;
        let i = 0;
        while (i + 1 < parts.length) {
          if (exec(parts[i], [x]).length > 0) {
            result = exec(parts[i + 1], [x]);
            break;
          }
          i += 2;
        }
        if (result === null) {
          result = i < parts.length ? exec(parts[i], [x]) : [x];
        }
        out = out.concat(result);
      }
      return out;
    },
    // repeat: one part = do it twice; more = until the first holds, do the rest
    '@': (parts, v) => {
      if (parts.length === 1) return exec(parts[0], exec(parts[0], v));
      let out = [];
      for (const x of v) {
        let cur = [x];
        let guard = 0;
        while (cur.length > 0 && guard < 10000 && exec(parts[0], cur).length === 0) {
          for (let i = 1; i < parts.length; i++) cur = exec(parts[i], cur);
          guard++;
        }
        out = out.concat(cur);
      }
      return out;
    }
  };

  // Each mark has a loudness: the number of stress marks right after it.
  const tokens = [];
  for (const c of Array.from(program)) {
    if (c === STRESS) {
      if (tokens.length > 0) tokens[tokens.length - 1].level++;
    } else if (steps[c] || tolls[c]) {
      tokens.push({ mark: c, level: 0 });
    } else {
      throw new Error('unknown mark: ' + c);
    }
  }

  let pos = 0;
  // A part runs on until a louder step, or a toll at least as loud as its own.
  function parse(limit) {
    const items = [];
    while (pos < tokens.length) {
      const t = tokens[pos];
      if (steps[t.mark]) {
        if (t.level > limit) break;
        pos++;
        items.push({ mark: t.mark });
      } else {
        if (t.level >= limit) break;
        const parts = [];
        while (pos < tokens.length && tokens[pos].mark === t.mark && tokens[pos].level === t.level) {
          pos++;
          parts.push(parse(t.level));
        }
        items.push({ mark: t.mark, parts: parts });
      }
    }
    return items;
  }

  function exec(items, v) {
    let cur = v;
    for (const it of items) {
      cur = it.parts ? tolls[it.mark](it.parts, cur) : steps[it.mark](cur);
    }
    return cur;
  }

  return exec(parse(Infinity), list.slice());
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "$",
  ":",
  "!",
  "+#",
  "$/",
  "=~",
  "?%?*?-",
  "?!?+?*",
  "?=?-?#",
  "?!?+*?-",
  "+++",
  "**",
  "//",
  "@+*",
  "&~&$",
  "&-&*",
  "&/&%",
  "&+*&~",
  "?%??+",
  "@=@+",
  "~?^=?^*?^*@=@+",
  "?%?*?-$^"
]
```