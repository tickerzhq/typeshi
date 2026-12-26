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
  // Every mark has a weight: the number of "." written right after it.
  // A mark owns all the lighter marks that follow it, up to the next mark
  // that is as heavy or heavier. Any mark may own any number of parts.
  //   plain step : do it, then do the owned parts in order
  //   &          : give the input to every owned part, join the results
  //   ?          : each number takes the first owned part that yields something
  //                (unchanged if none does)
  //   @          : like ?, but again and again until nothing changes
  const steps = {
    "+": l => l.map(x => x + 1),
    "*": l => l.map(x => x * 2),
    "~": l => l.map(x => 0 - x),
    "=": l => l.map(x => x * x),
    "%": l => l.slice().reverse(),
    "^": l => l.slice().sort((a, b) => a - b),
    "-": l => l.slice(1),
    ":": l => l.filter(x => x % 2 === 0),
    "$": l => l.filter(x => x > 0),
    "#": l => l.filter(x => x > 5)
  };

  const root = { mark: "", weight: Infinity, parts: [] };
  const items = [];
  for (const c of Array.from(program)) {
    if (c === ".") {
      if (items.length) items[items.length - 1].weight++;
    } else {
      items.push({ mark: c, weight: 0, parts: [] });
    }
  }
  const stack = [root];
  for (const item of items) {
    while (stack[stack.length - 1].weight <= item.weight) stack.pop();
    stack[stack.length - 1].parts.push(item);
    stack.push(item);
  }

  function sequence(parts, l) {
    let cur = l;
    for (const p of parts) cur = exec(p, cur);
    return cur;
  }

  function choose(parts, x) {
    for (const p of parts) {
      const r = exec(p, [x]);
      if (r.length > 0) return r;
    }
    return [x];
  }

  function settle(parts, x) {
    let cur = [x];
    for (let i = 0; i < 100000; i++) {
      const next = [];
      for (const y of cur) for (const z of choose(parts, y)) next.push(z);
      if (next.length === cur.length && next.every((v, k) => v === cur[k])) return cur;
      cur = next;
      if (cur.length > 10000) return cur;
    }
    return cur;
  }

  function exec(node, l) {
    const out = [];
    if (node.mark === "&") {
      for (const p of node.parts) for (const v of exec(p, l)) out.push(v);
      return out;
    }
    if (node.mark === "?") {
      for (const x of l) for (const v of choose(node.parts, x)) out.push(v);
      return out;
    }
    if (node.mark === "@") {
      for (const x of l) for (const v of settle(node.parts, x)) out.push(v);
      return out;
    }
    const f = steps[node.mark];
    if (!f) throw new Error("unknown mark: " + node.mark);
    return sequence(node.parts, f(l));
  }

  return sequence(root.parts, list.slice());
}
```

+
add one

*
double

~
negate

%
reverse

^
sort

:
keep the even

$
keep the positive

+=
add one, then square

^-
sort, then drop the first

#%
keep the over five, then reverse

?..:.*~.
for each number: if even {double} else {negate}

?..$.+*.
for each number: if positive {add one} else {double}

?..#.~=.
for each number: if over five {negate} else {square}

?..$.+*~.
for each number: if positive {add one, then double} else {negate}

+++
3 times {add one}

**
2 times {double}

--
2 times {drop the first}

+*+*
2 times {add one, then double}

&.%^
join {reverse} and {sort}

&.~*
join {negate} and {double}

&.-:
join {drop the first} and {keep the even}

&..+.*%.
join {add one, then double} and {reverse}

?.:+
for each number: until even {add one}

@.#+
for each number: until over five {add one}

%*@.#+
double, then for each number: until over five {add one}, then reverse

?..:.*~.^..
for each number: if even {double} else {negate}, then sort

?...$..&.*=+..
for each number: if positive {join {double} and {square}} else {add one}

?...#..~&..+*
for each number: if over five {negate} else {join {add one} and {double}}

&...+..&.%-^..
join {add one, then join {reverse} and {drop the first}} and {sort}

&...%..*..&.^$
join {reverse} and {double, then join {sort} and {keep the positive}}

@...#?..$.*+.
for each number: until over five {for each number: if positive {double} else {add one}}

@...:?..$.+~.
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.