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
  // Every action wears a dress: the run of . and : written just before it.
  // An action owns the following actions whose dress is longer than its own.
  // Neighbours in the same dress form one part; a change of dress starts another.
  // Actions in one part are done in order.
  const acts = {
    "+": l => l.map(x => x + 1),
    "*": l => l.map(x => x * 2),
    "-": l => l.map(x => 0 - x),
    "^": l => l.map(x => x * x),
    "~": l => l.slice().reverse(),
    "/": l => l.slice().sort((a, b) => a - b),
    "!": l => l.slice(1),
    "=": l => l.slice()
  };
  const tests = {
    "%": x => x % 2 === 0,
    "$": x => x > 0,
    "#": x => x > 5
  };
  const items = [];
  let dress = "";
  for (const c of program) {
    if (c === "." || c === ":") {
      dress += c;
    } else if (c === "@" || acts[c] || tests[c]) {
      items.push({ mark: c, dress: dress });
      dress = "";
    } else {
      throw new Error("unknown mark " + c);
    }
  }

  function build(seq, depth) {
    const out = [];
    let i = 0;
    while (i < seq.length) {
      let mark = "=";
      if (seq[i].dress.length <= depth) {
        mark = seq[i].mark;
        i++;
      }
      const groups = [];
      let last = null;
      while (i < seq.length && seq[i].dress.length > depth) {
        const c = seq[i].dress[depth];
        if (c !== last) {
          groups.push([]);
          last = c;
        }
        groups[groups.length - 1].push(seq[i]);
        i++;
      }
      out.push({ mark: mark, parts: groups.map(g => build(g, depth + 1)) });
    }
    return out;
  }

  function exec(steps, input) {
    let l = input.slice();
    let tally = 0;
    for (const s of steps) {
      const parts = s.parts;
      if (s.mark === "@") {
        // adjacent repeat marks count the rounds
        tally++;
        if (parts.length) {
          for (let k = 0; k < tally; k++) {
            for (const p of parts) l = exec(p, l);
          }
          tally = 0;
        }
        continue;
      }
      tally = 0;
      const test = tests[s.mark];
      if (test) {
        if (parts.length === 0) {
          // no parts: keep what passes
          l = l.filter(test);
        } else if (parts.length === 1) {
          // one part: do it to each number until it passes
          const res = [];
          for (const x of l) {
            let cur = [x];
            let n = 0;
            while (n < 1000 && cur.length < 10000 && !cur.every(test)) {
              cur = exec(parts[0], cur);
              n++;
            }
            for (const y of cur) res.push(y);
          }
          l = res;
        } else {
          // more parts: first if it passes, otherwise the rest
          const res = [];
          for (const x of l) {
            let cur = [x];
            if (test(x)) {
              cur = exec(parts[0], cur);
            } else {
              for (let k = 1; k < parts.length; k++) cur = exec(parts[k], cur);
            }
            for (const y of cur) res.push(y);
          }
          l = res;
        }
      } else {
        l = acts[s.mark](l);
        if (parts.length) {
          // each part gets the result; what they give is joined
          const res = [];
          for (const p of parts) {
            for (const y of exec(p, l)) res.push(y);
          }
          l = res;
        }
      }
    }
    return l;
  }

  return exec(build(items, 0), list);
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

~#
keep the over five, then reverse

%.*:-
for each number: if even {double} else {negate}

$.+:*
for each number: if positive {add one} else {double}

#.-:^
for each number: if over five {negate} else {square}

$.+.*:-
for each number: if positive {add one, then double} else {negate}

@@@.+
3 times {add one}

@@.*
2 times {double}

@@.!
2 times {drop the first}

@@.+.*
2 times {add one, then double}

=.~:/
join {reverse} and {sort}

=.-:*
join {negate} and {double}

=.!:%
join {drop the first} and {keep the even}

=.+.*:~
join {add one, then double} and {reverse}

%.=:+
for each number: until even {add one}

#.+
for each number: until over five {add one}

~#.*:*:#:.+
double, then for each number: until over five {add one}, then reverse

%.*:-/
for each number: if even {double} else {negate}, then sort

$.=..*.:^:+
for each number: if positive {join {double} and {square}} else {add one}

#.-:=:.+::*
for each number: if over five {negate} else {join {add one} and {double}}

=.+..~.:!:/
join {add one, then join {reverse} and {drop the first}} and {sort}

=.~:*:./::$
join {reverse} and {double, then join {sort} and {keep the positive}}

#.$..*.:+
for each number: until over five {for each number: if positive {double} else {add one}}

%.$..+.:-
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.