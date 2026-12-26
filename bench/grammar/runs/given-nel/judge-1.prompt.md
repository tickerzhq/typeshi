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

$
keep the positive

+^
add one, then square

/!
sort, then drop the first

#~
keep the over five, then reverse

%:*-
for each number: if even {double} else {negate}

$:+*
for each number: if positive {add one} else {double}

#:-^
for each number: if over five {negate} else {square}

$:+-*
for each number: if positive {add one, then double} else {negate}

+++
3 times {add one}

**
2 times {double}

!!
2 times {drop the first}

+*+*
2 times {add one, then double}

&&~/
join {reverse} and {sort}

&&-*
join {negate} and {double}

&&!%
join {drop the first} and {keep the even}

&&+~*
join {add one, then double} and {reverse}

%@.+
for each number: until even {add one}

#@.+
for each number: until over five {add one}

~*#@.+
double, then for each number: until over five {add one}, then reverse

%:*-//
for each number: if even {double} else {negate}, then sort

$:&+&.*.^
for each number: if positive {join {double} and {square}} else {add one}

#:-&.&.+.*
for each number: if over five {negate} else {join {add one} and {double}}

&&./&.&.~.!.+.+
join {add one, then join {reverse} and {drop the first}} and {sort}

&&&~/$.**
join {reverse} and {double, then join {sort} and {keep the positive}}

#@.$.:.*.+
for each number: until over five {for each number: if positive {double} else {add one}}

%$:.+-..+
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.