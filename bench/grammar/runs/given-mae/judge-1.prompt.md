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
  const REST = ".";
  const steps = {
    "+": xs => xs.map(x => x + 1),
    "*": xs => xs.map(x => x * 2),
    "-": xs => xs.map(x => 0 - x),
    "^": xs => xs.map(x => x * x),
    "~": xs => xs.slice().reverse(),
    "/": xs => xs.slice().sort((a, b) => a - b),
    "!": xs => xs.slice(1)
  };
  const tests = {
    "%": x => x % 2 === 0,
    "=": x => x > 0,
    "#": x => x > 5
  };
  const JOIN = "&";
  const TURN = ":";

  // Find the beat of the owner at text[0] and lift out its parts.
  function unweave(text) {
    const n = text.length;
    if (n < 2) return [];
    let width = n;
    for (let w = 2; w <= n; w++) {
      if (n % w !== 0) continue;
      let steady = true;
      for (let k = 0; k < n; k += w) {
        if (text[k] !== text[0]) { steady = false; break; }
      }
      if (steady) { width = w; break; }
    }
    const parts = [];
    for (let c = 1; c < width; c++) {
      parts.push(text.filter((_, i) => i % width === c));
    }
    return parts;
  }

  function joinAll(parts, xs) {
    let out = [];
    for (const p of parts) out = out.concat(go(p, xs));
    return out;
  }

  function own(text, xs) {
    const mark = text[0];
    const parts = unweave(text);
    if (mark === JOIN) return joinAll(parts, xs);
    if (mark === TURN) {
      let cur = xs;
      for (const p of parts) cur = go(p, cur);
      return cur;
    }
    const ok = tests[mark];
    // no parts: keep what passes
    if (parts.length === 0) return xs.filter(ok);
    let out = [];
    for (const x of xs) {
      if (parts.length === 1) {
        // one part: do it until the test passes
        let cur = [x];
        let guard = 0;
        while (!cur.every(ok) && guard < 100000 && cur.length < 100000) {
          let next = [];
          for (const v of cur) {
            next = next.concat(ok(v) ? [v] : go(parts[0], [v]));
          }
          cur = next;
          guard++;
        }
        out = out.concat(cur);
      } else if (ok(x)) {
        // several parts: the first is for passers, the others for the rest
        out = out.concat(go(parts[0], [x]));
      } else {
        out = out.concat(joinAll(parts.slice(1), [x]));
      }
    }
    return out;
  }

  function go(text, xs) {
    let cur = xs.slice();
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === REST) continue;
      if (Object.prototype.hasOwnProperty.call(steps, c)) {
        cur = steps[c](cur);
      } else if (c === JOIN || c === TURN ||
                 Object.prototype.hasOwnProperty.call(tests, c)) {
        return own(text.slice(i), cur);
      }
    }
    return cur;
  }

  return go(Array.from(program), list);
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

/
sort

%
keep the even

=
keep the positive

+^
add one, then square

/!
sort, then drop the first

:#~
keep the over five, then reverse

%*-
for each number: if even {double} else {negate}

=+*
for each number: if positive {add one} else {double}

#-^
for each number: if over five {negate} else {square}

=+.=*-
for each number: if positive {add one, then double} else {negate}

+++
3 times {add one}

**
2 times {double}

!!
2 times {drop the first}

+*+*
2 times {add one, then double}

&~/
join {reverse} and {sort}

&-*
join {negate} and {double}

&!%
join {drop the first} and {keep the even}

&+.&*~
join {add one, then double} and {reverse}

%+
for each number: until even {add one}

#+
for each number: until over five {add one}

*~#+
double, then for each number: until over five {add one}, then reverse

:%.:*.:-/
for each number: if even {double} else {negate}, then sort

=&.=*.=^+
for each number: if positive {join {double} and {square}} else {add one}

#.&#.+#-*
for each number: if over five {negate} else {join {add one} and {double}}

&+.&&.&~.&!/
join {add one, then join {reverse} and {drop the first}} and {sort}

&.*&.&&./&~=
join {reverse} and {double, then join {sort} and {keep the positive}}

#=#*#+
for each number: until over five {for each number: if positive {double} else {add one}}

%=%+%-
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.