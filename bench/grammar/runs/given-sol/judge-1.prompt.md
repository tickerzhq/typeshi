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
  var REST = ".";
  var fuel = 200000;
  var steps = {
    "+": function (l) { return l.map(function (x) { return x + 1; }); },
    "*": function (l) { return l.map(function (x) { return x * 2; }); },
    "-": function (l) { return l.map(function (x) { return 0 - x; }); },
    "^": function (l) { return l.map(function (x) { return x * x; }); },
    "~": function (l) { return l.slice().reverse(); },
    "/": function (l) { return l.slice().sort(function (a, b) { return a - b; }); },
    "%": function (l) { return l.slice(1); }
  };
  var tests = {
    "=": function (x) { return x % 2 === 0; },
    "!": function (x) { return x > 0; },
    "#": function (x) { return x > 5; }
  };
  var others = { "&": 1, "@": 1, "?": 1, "$": 2, "§": 3 };

  function has(o, c) { return Object.prototype.hasOwnProperty.call(o, c); }

  // Pull the woven parts out of a strand that begins with its owner.
  function unweave(t) {
    var n = t.length, p, q, j, ok, parts = [];
    if (n < 2) return parts;
    for (p = 2; p < n; p++) {
      ok = true;
      for (q = p; q < n; q += p) {
        if (t[q] !== t[0]) { ok = false; break; }
      }
      if (ok) break;
    }
    for (j = 1; j < p; j++) {
      var part = [];
      for (q = j; q < n; q += p) part.push(t[q]);
      parts.push(part);
    }
    return parts;
  }

  function inTurn(parts, l) {
    for (var i = 0; i < parts.length; i++) l = exec(parts[i], l);
    return l;
  }

  function own(t, l) {
    var c = t[0], parts = unweave(t), out = [], i;
    if (has(tests, c)) {
      if (parts.length === 0) return l.filter(tests[c]);
      l.forEach(function (x) {
        var r = tests[c](x) ? exec(parts[0], [x]) : inTurn(parts.slice(1), [x]);
        r.forEach(function (y) { out.push(y); });
      });
      return out;
    }
    if (parts.length === 0) return l;
    if (c === "&") {
      parts.forEach(function (part) {
        exec(part, l).forEach(function (y) { out.push(y); });
      });
      return out;
    }
    if (c === "?") {
      if (parts.length < 2) return l;
      var body = parts.slice(1);
      var todo = l.slice().reverse();
      while (todo.length) {
        var x = todo.pop();
        if (fuel <= 0 || exec(parts[0], [x]).length > 0) { out.push(x); continue; }
        fuel--;
        var r = inTurn(body, [x]);
        for (i = r.length - 1; i >= 0; i--) todo.push(r[i]);
      }
      return out;
    }
    for (i = 0; i < others[c]; i++) l = inTurn(parts, l);
    return l;
  }

  function exec(strand, l) {
    var t = strand.slice();
    while (t.length && t[t.length - 1] === REST) t.pop();
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (has(tests, c) || has(others, c)) return own(t.slice(i), l);
      if (has(steps, c)) l = steps[c](l);
    }
    return l;
  }

  return exec(Array.from(program), list.slice());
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

=
keep the even

!
keep the positive

+^
add one, then square

@/%
sort, then drop the first

~#
keep the over five, then reverse

=*-
for each number: if even {double} else {negate}

!+*
for each number: if positive {add one} else {double}

#-^
for each number: if over five {negate} else {square}

!+-!*.
for each number: if positive {add one, then double} else {negate}

§+
3 times {add one}

$*
2 times {double}

$%
2 times {drop the first}

$+*
2 times {add one, then double}

&~/
join {reverse} and {sort}

&-*
join {negate} and {double}

&%=
join {drop the first} and {keep the even}

&+~&*.
join {add one, then double} and {reverse}

=.+
for each number: until even {add one}

?#+
for each number: until over five {add one}

~*?#+
double, then for each number: until over five {add one}, then reverse

@=/@*.@-.
for each number: if even {double} else {negate}, then sort

!&+!*.!^.
for each number: if positive {join {double} and {square}} else {add one}

#-&#.+#.*
for each number: if over five {negate} else {join {add one} and {double}}

&~%/&++.
join {add one, then join {reverse} and {drop the first}} and {sort}

&~/*&.*!
join {reverse} and {double, then join {sort} and {keep the positive}}

?#!?.*?.+
for each number: until over five {for each number: if positive {double} else {add one}}

?=!?.+?.-
for each number: until even {for each number: if positive {add one} else {negate}}

Think it through, then end with one json code block: {"ways": [the numbers of the ways it is, empty for none], "why": "how parts are found, in one or two sentences", "nearest": "the closest notation people use that you know of, listed here or not"}.