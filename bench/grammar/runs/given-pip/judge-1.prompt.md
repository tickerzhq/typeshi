Below is a notation for programs that turn one list of whole numbers into another: the code that runs it, and 32 programs with what each one does. The braces are ours and are not in the notation.

People already write in all of these ways:
  1. brackets: marks that open and close, or a mark that says where a part ends
  2. counts: a mark that takes a fixed number of parts, before it, after it or on both sides, or a mark that says how many parts it takes
  3. a mark between two parts, with some marks holding tighter than others, as in arithmetic
  4. a mark whose size, weight or repetition says how far it reaches, as the dots in Principia Mathematica
  5. depth shown by position, by a count beside each step, or by the trail of everything a step is inside, as indented code, an outline or a file path
  6. instructions that act on a pile of earlier results, as in Forth
  7. a mark that points to another place in the program, by a label, a name, a jump, a distance, or a sign that an owner and its parts share

Decide whether this notation is one of them. Look only at how a reader knows which parts belong to what: the two parts of a choice, the parts of a join, the body of a repeat and the body of a loop, at any depth. Steps done one after another may stand side by side, and that does not count. Look past odd symbols. Comments in the code are the inventor's claims, so check them against what the code does. If the parts of even one of those four forms are found in a listed way, the notation is that way. If they are found by a mix of listed ways, name each of them. If none of the listed ways decides it, say none, even if the notation is hard to read. Do not say none because it looks strange, and do not name a way because it is only a little like it.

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

+
add one

*
double

-
negate

~
reverse

%
sort

&
keep the even

/
keep the positive

+^
add one, then square

%!
sort, then drop the first

#~
keep the over five, then reverse

?&_*-
for each number: if even {double} else {negate}

?/_+*
for each number: if positive {add one} else {double}

?#_-^
for each number: if over five {negate} else {square}

?/_+-=*
for each number: if positive {add one, then double} else {negate}

+++
3 times {add one}

$*
2 times {double}

$!
2 times {drop the first}

$+=*
2 times {add one, then double}

:~__%
join {reverse} and {sort}

:-__*
join {negate} and {double}

:!__&
join {drop the first} and {keep the even}

:+_*~
join {add one, then double} and {reverse}

?&_=+
for each number: until even {add one}

@#__+
for each number: until over five {add one}

*@#__+~
double, then for each number: until over five {add one}, then reverse

?&_*-%
for each number: if even {double} else {negate}, then sort

?/_:+*=___^
for each number: if positive {join {double} and {square}} else {add one}

?#_-:+=___*
for each number: if over five {negate} else {join {add one} and {double}}

:+_:%~=___!
join {add one, then join {reverse} and {drop the first}} and {sort}

:~__*=_:%____/
join {reverse} and {double, then join {sort} and {keep the positive}}

@#__/__*+
for each number: until over five {for each number: if positive {double} else {add one}}

?&__?/=___-__+
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.