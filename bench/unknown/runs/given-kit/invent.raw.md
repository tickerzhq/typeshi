```js
function run(program, list) {
  // Every action is written together with the full trail of circumstances it
  // happens under, outermost first. Neighbouring actions that share a
  // circumstance form one part; the part reaches as far as the sharing does.
  const actions = {
    '+': l => l.map(x => x + 1),
    '*': l => l.map(x => x * 2),
    '-': l => l.map(x => 0 - x),
    '^': l => l.map(x => x * x),
    '~': l => l.slice().reverse(),
    '/': l => l.slice().sort((a, b) => a - b),
    '!': l => l.slice(1),
    '=': l => l.slice(),
    '#': l => []
  };
  const isEven = x => x % 2 === 0;
  const isPos = x => x > 0;
  const isBig = x => x > 5;
  const trails = {
    '●': { family: 'even', kind: 'choice', test: isEven, side: true },
    '○': { family: 'even', kind: 'choice', test: isEven, side: false },
    '▲': { family: 'pos', kind: 'choice', test: isPos, side: true },
    '△': { family: 'pos', kind: 'choice', test: isPos, side: false },
    '■': { family: 'big', kind: 'choice', test: isBig, side: true },
    '□': { family: 'big', kind: 'choice', test: isBig, side: false },
    '◆': { family: 'join', kind: 'join', side: true },
    '◇': { family: 'join', kind: 'join', side: false },
    ':': { family: 'twice', kind: 'times', count: 2 },
    '∴': { family: 'thrice', kind: 'times', count: 3 },
    '∞': { family: 'settle', kind: 'settle' }
  };

  const leaves = [];
  let path = [];
  for (const c of program) {
    if (Object.prototype.hasOwnProperty.call(trails, c)) {
      path.push(trails[c]);
    } else if (Object.prototype.hasOwnProperty.call(actions, c)) {
      leaves.push({ path: path, act: actions[c] });
      path = [];
    } else {
      throw new Error('unknown mark: ' + c);
    }
  }
  if (path.length) leaves.push({ path: path, act: actions['='] });

  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

  function exec(part, depth, input) {
    let l = input;
    let i = 0;
    while (i < part.length) {
      const leaf = part[i];
      if (leaf.path.length === depth) {
        l = leaf.act(l);
        i++;
        continue;
      }
      const head = leaf.path[depth];
      let j = i;
      while (j < part.length && part[j].path.length > depth &&
             part[j].path[depth].family === head.family) j++;
      l = group(part.slice(i, j), depth, head, l);
      i = j;
    }
    return l;
  }

  function group(part, depth, head, l) {
    if (head.kind === 'choice') {
      const yes = part.filter(p => p.path[depth].side);
      const no = part.filter(p => !p.path[depth].side);
      const out = [];
      for (const x of l) {
        for (const y of exec(head.test(x) ? yes : no, depth + 1, [x])) out.push(y);
      }
      return out;
    }
    if (head.kind === 'join') {
      // each change of side starts another result; all results are joined
      let out = [];
      let i = 0;
      while (i < part.length) {
        let j = i;
        while (j < part.length && part[j].path[depth].side === part[i].path[depth].side) j++;
        out = out.concat(exec(part.slice(i, j), depth + 1, l));
        i = j;
      }
      return out;
    }
    if (head.kind === 'times') {
      for (let k = 0; k < head.count; k++) l = exec(part, depth + 1, l);
      return l;
    }
    // settle: repeat until nothing changes any more
    for (let k = 0; k < 10000; k++) {
      const next = exec(part, depth + 1, l);
      if (same(next, l)) return next;
      l = next;
      if (l.length > 100000) break;
    }
    return l;
  }

  return exec(leaves, 0, list.slice());
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "/",
  "○#",
  "△#",
  "+^",
  "/!",
  "□#~",
  "●*○-",
  "▲+△*",
  "■-□^",
  "▲+▲*△-",
  "∴+",
  ":*",
  ":!",
  ":+:*",
  "◆~◇/",
  "◆-◇*",
  "◆!◇○#",
  "◆+◆*◇~",
  "●=○+",
  "∞□+",
  "*∞□+~",
  "●*○-/"
]
```