Programs are sung by voices taking turns. Some marks are entrances: a question ("evens"), "the others", "the others, again and again", or "everybody". Entrances standing together bring in one voice each, so the number of voices is whatever entered. After that, the voices speak one mark each, in order of entry, round after round. A step belongs to whichever voice's turn it is. A resting voice says the idle mark. When all voices say the same mark in one round, they have merged, and that mark is one step for everyone. A lone entrance merges at once, so it simply filters. Any voice's own marks, lifted out, form a complete program, in which further voices may enter, to any depth.

```js
function run(program, list) {
  const steps = {
    '+': v => v.map(x => x + 1),
    '*': v => v.map(x => x * 2),
    '-': v => v.map(x => 0 - x),
    '^': v => v.map(x => x * x),
    '~': v => v.slice().reverse(),
    '/': v => v.slice().sort((a, b) => a - b),
    '!': v => v.slice(1)
  };
  const asks = {
    '%': x => x % 2 === 0,
    '$': x => x > 0,
    '#': x => x > 5
  };
  const REST = '.', ALL = '&', OTHERS = ':', AGAIN = '@';
  let fuel = 1000000;

  function exec(text, input) {
    let p = text.slice();
    let v = input.slice();
    while (p.length) {
      const m = p[0];
      if (m in steps) {
        v = steps[m](v);
        p = p.slice(1);
        continue;
      }
      if (!(m in asks) && m !== ALL && m !== OTHERS && m !== AGAIN) {
        p = p.slice(1); // idle mark
        continue;
      }
      // voices enter
      let k = 1;
      if (m === ALL) {
        while (p[k] === ALL) k++;
      } else if (m in asks) {
        while (k < p.length && p[k] in asks) k++;
        if (p[k] === OTHERS || p[k] === AGAIN) k++;
      }
      const heads = p.slice(0, k);
      const voices = heads.map(() => []);
      let rest = p.slice(k);
      // voices take turns until they all say the same mark
      if (k > 1) {
        while (rest.length) {
          const round = rest.slice(0, k);
          while (round.length < k) round.push(REST);
          rest = rest.slice(k);
          if (round.every(c => c === round[0])) {
            rest = [round[0]].concat(rest);
            break;
          }
          round.forEach((c, j) => voices[j].push(c));
        }
      }
      p = rest;

      const out = [];
      if (m === ALL) {
        for (const voice of voices) {
          for (const y of exec(voice, v)) out.push(y);
        }
      } else {
        const todo = v.slice().reverse();
        while (todo.length) {
          const x = todo.pop();
          const j = heads.findIndex(h => !(h in asks) || asks[h](x));
          if (j < 0) continue;
          const got = exec(voices[j], [x]);
          if (heads[j] === AGAIN && k > 1 && fuel-- > 0) {
            for (let i = got.length - 1; i >= 0; i--) todo.push(got[i]);
          } else {
            for (const y of got) out.push(y);
          }
        }
      }
      v = out;
    }
    return v;
  }

  return exec(Array.from(program), list);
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
  "$",
  "+^",
  "/!",
  "#~",
  "%:*-",
  "$:+*",
  "#:-^",
  "$:+-*",
  "+++",
  "**",
  "!!",
  "+*+*",
  "&&~/",
  "&&-*",
  "&&!%",
  "&&+~*",
  "%@.+",
  "#@.+",
  "~*#@.+",
  "%:*-//",
  "$:&+&.*.^",
  "#:-&.&.+.*",
  "&&./&.&.~.!.+.+",
  "&&&~/$.**",
  "#@.$.:.*.+",
  "%$:.+-..+"
]
```