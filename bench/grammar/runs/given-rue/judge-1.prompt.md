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
  const steps = {
    '+': l => l.map(x => x + 1),
    '*': l => l.map(x => x * 2),
    '-': l => l.map(x => 0 - x),
    '^': l => l.map(x => x * x),
    '~': l => l.slice().reverse(),
    '/': l => l.slice().sort((a, b) => a - b),
    '!': l => l.slice(1),
    '%': l => l.filter(x => x % 2 === 0),
    '=': l => l.filter(x => x > 0),
    '#': l => l.filter(x => x > 5),
    '.': l => l.slice()
  };
  const weaves = '&?@';

  function parse(s) {
    const nodes = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (!weaves.includes(c)) {
        if (steps[c]) nodes.push(steps[c]);
        i++;
        continue;
      }
      const next = s.indexOf(c, i + 1);
      const width = next < 0 ? s.length - i : next - i;
      const voices = [];
      for (let v = 1; v < width; v++) voices.push([]);
      let k = i;
      while (k < s.length && s[k] === c) {
        for (let v = 1; v < width; v++) {
          if (k + v < s.length) voices[v - 1].push(s[k + v]);
        }
        k += width;
      }
      i = Math.min(k, s.length);
      nodes.push(weave(c, voices.map(parse)));
    }
    return nodes;
  }

  function exec(nodes, l) {
    let cur = l;
    for (const f of nodes) cur = f(cur);
    return cur;
  }

  // An element goes to the first voice whose opening step keeps it.
  function route(voices, x) {
    for (let v = 0; v < voices.length; v++) {
      const kept = exec(voices[v].slice(0, 1), [x]);
      if (kept.length) return { v: v, out: exec(voices[v].slice(1), kept) };
    }
    return null;
  }

  function weave(c, voices) {
    if (c === '&') {
      return l => {
        let out = [];
        for (const v of voices) out = out.concat(exec(v, l));
        return out;
      };
    }
    if (c === '?') {
      return l => {
        let out = [];
        for (const x of l) {
          const r = route(voices, x);
          if (r) out = out.concat(r.out);
        }
        return out;
      };
    }
    // '@': like '?', but only the first voice lets an element go;
    // every other voice sends it round again.
    return l => {
      let out = [];
      for (const x of l) {
        let pending = [x];
        let fuel = 10000;
        while (pending.length && fuel-- > 0) {
          const y = pending.shift();
          const r = route(voices, y);
          if (!r) continue;
          if (r.v === 0) out = out.concat(r.out);
          else pending = r.out.concat(pending);
        }
      }
      return out;
    };
  }

  return exec(parse(Array.from(program)), list.slice());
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

#~
keep the over five, then reverse

?%.?*-
for each number: if even {double} else {negate}

?=.?+*
for each number: if positive {add one} else {double}

?#.?-^
for each number: if over five {negate} else {square}

?=.?+-?*.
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

&+~&*.
join {add one, then double} and {reverse}

?%.?.+
for each number: until even {add one}

@#.@.+
for each number: until over five {add one}

*@#.@.+~
double, then for each number: until over five {add one}, then reverse

?%.?*-/
for each number: if even {double} else {negate}, then sort

?=.?&+?*.?^.
for each number: if positive {join {double} and {square}} else {add one}

?#.?-&?.+?.*
for each number: if over five {negate} else {join {add one} and {double}}

&++/&~!.
join {add one, then join {reverse} and {drop the first}} and {sort}

&~*&.&&./&.=
join {reverse} and {double, then join {sort} and {keep the positive}}

@#=.@.*+
for each number: until over five {for each number: if positive {double} else {add one}}

@%=.@.+-
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.