An owner keeps a beat. It returns at a steady spacing to the end of its strand, and that spacing (the smallest that fits, or the whole strand if it never returns) cuts the strand into equal bars. The marks between two beats number the parts, so the same owner may have one part or many. A part is not a stretch of text: it is every mark at the same place in successive bars, so parts are woven through each other. Pulled out, each part is a strand of its own, read the same way, with its own owners and beats at any depth. A rest mark fills a place where a part has nothing to do. Plain steps before an owner simply happen first.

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

```json
[
  "+",
  "*",
  "-",
  "~",
  "/",
  "=",
  "!",
  "+^",
  "@/%",
  "~#",
  "=*-",
  "!+*",
  "#-^",
  "!+-!*.",
  "§+",
  "$*",
  "$%",
  "$+*",
  "&~/",
  "&-*",
  "&%=",
  "&+~&*.",
  "=.+",
  "?#+",
  "~*?#+",
  "@=/@*.@-.",
  "!&+!*.!^.",
  "#-&#.+#.*",
  "&~%/&++.",
  "&~/*&.*!",
  "?#!?.*?.+",
  "?=!?.+?.-"
]
```