The program is dealt out like cards, one mark per turn, to a circle of parts that starts with one player. The marks a player collects are its steps, in order. An owner mark seats a new part at the end of the circle, and that part is dealt to in the same round. Each time the owner's player is then dealt a rest, the owner seats one more part. Once that player gets any other mark, the owner takes no more. So parts are interleaved, never stretches of text. None needs an end, because each stays in the circle until the text runs out, and the number of parts depends on how long the owner's player rests. A rest elsewhere just passes. A part dealt only rests doesn't count.

```js
function run(program, list) {
  const REST = "_";
  const OWNERS = ":?@$";
  const STEPS = {
    "+": l => l.map(x => x + 1),
    "*": l => l.map(x => x * 2),
    "-": l => l.map(x => 0 - x),
    "^": l => l.map(x => x * x),
    "~": l => l.slice().reverse(),
    "%": l => l.slice().sort((a, b) => a - b),
    "!": l => l.slice(1),
    "&": l => l.filter(x => x % 2 === 0),
    "/": l => l.filter(x => x > 0),
    "#": l => l.filter(x => x > 5),
    "=": l => l.slice()
  };

  // Deal the marks round the circle of parts.
  const marks = Array.from(program);
  const top = { steps: [], hold: null };
  const circle = [top];
  const seat = owner => {
    const part = { steps: [], hold: null };
    owner.parts.push(part);
    circle.push(part);
  };
  let pos = 0;
  while (pos < marks.length) {
    for (let i = 0; i < circle.length && pos < marks.length; i++) {
      const m = marks[pos++];
      const player = circle[i];
      if (m === REST) {
        if (player.hold) seat(player.hold);
      } else if (OWNERS.includes(m)) {
        const owner = { op: m, parts: [] };
        player.steps.push(owner);
        player.hold = owner;
        seat(owner);
      } else if (Object.prototype.hasOwnProperty.call(STEPS, m)) {
        player.steps.push(m);
        player.hold = null;
      } else {
        throw new Error("unknown mark " + m);
      }
    }
  }

  let fuel = 1000000;

  function runPart(part, l) {
    let cur = l;
    for (const s of part.steps) {
      cur = typeof s === "string" ? STEPS[s](cur) : runOwner(s, cur);
    }
    return cur;
  }

  function runOwner(owner, l) {
    const parts = owner.parts.filter(p => p.steps.length > 0);
    if (parts.length === 0) return l.slice();

    if (owner.op === ":") {
      // every part gets the same input, results are joined
      let out = [];
      for (const p of parts) out = out.concat(runPart(p, l));
      return out;
    }

    if (owner.op === "$") {
      // all parts in order, the whole thing twice
      let cur = l;
      for (let k = 0; k < 2; k++) {
        for (const p of parts) cur = runPart(p, cur);
      }
      return cur;
    }

    // "?" : each number goes to the first part that lets it through
    // "@" : the same, going round again until the first part takes it
    const again = owner.op === "@";
    const go = (x, depth) => {
      if (depth > 1500 || --fuel < 0) return [x];
      for (let k = 0; k < parts.length; k++) {
        const r = runPart(parts[k], [x]);
        if (r.length > 0) {
          if (!again || k === 0) return r;
          let out = [];
          for (const y of r) out = out.concat(go(y, depth + 1));
          return out;
        }
      }
      return [];
    };
    let out = [];
    for (const x of l) out = out.concat(go(x, 0));
    return out;
  }

  return runPart(top, list.slice());
}
```

```json
[
  "+",
  "*",
  "-",
  "~",
  "%",
  "&",
  "/",
  "+^",
  "%!",
  "#~",
  "?&_*-",
  "?/_+*",
  "?#_-^",
  "?/_+-=*",
  "+++",
  "$*",
  "$!",
  "$+=*",
  ":~__%",
  ":-__*",
  ":!__&",
  ":+_*~",
  "?&_=+",
  "@#__+",
  "*@#__+~",
  "?&_*-%",
  "?/_:+*=___^",
  "?#_-:+=___*",
  ":+_:%~=___!",
  ":~__*=_:%____/",
  "@#__/__*+",
  "?&__?/=___-__+"
]
```