Redesign this programming language so that a model which learns it solves MORE PROBLEMS CORRECTLY. Only models write and read it, so it does not have to look like any language you know, and it does not have to be short. You may change anything: the meaning of what is there, new constructs, new built-ins, what is an error and what is repaired, how a program is laid out, the whole model of computation. A new spelling alone will not help.

# What wins

Another model writes a primer (at most 2500 tokens) for your version. A small model that has never seen the language reads only that primer and three worked programs, then writes 24 programs in one reply, once, with nothing to run. It cannot think first: it writes each program straight down, from the first word to the last, and never goes back. The tasks are hidden from you. They are general: state carried across steps, conditions, composition, parsing, ordering, dates, search, simulation, many rules and edge cases each, described in a paragraph of English with two examples. A program counts only if it is right on all of about 65 hidden inputs. The score is the number of programs that count. Tokens are reported and do not decide.

So think about WHY a careful but small model gets such a program wrong, and what a language could do so that the mistake is impossible, is caught, or is never needed. Do not build in a solution to one of the practice tasks below: the hidden tasks are different ones.

# The language now

It is the starting core. This JavaScript is the whole definition: `run(program, input)` returns the answer or throws. Input and answer are plain JSON values, numbers are whole.
```js
// The core: the smallest executable language with state, conditions, loops, names and functions.
// run(program, input) returns the program's answer or throws. Plain JavaScript, no imports.
function lex(src) {
  const out = [], re = /\s+|\/\/[^\n]*|("(?:[^"\\\n]|\\["\\n])*")|(\d+)|([A-Za-z_]\w*)|(==|!=|<=|>=|&&|\|\||[-+*\/%<>=!()[\]{},;:])/y;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex, m = re.exec(src);
    if (!m) throw new Error("bad character at " + JSON.stringify(src.slice(at, at + 12)));
    if (m[1] !== undefined) out.push({ t: "lit", v: JSON.parse(m[1]) });
    else if (m[2] !== undefined) out.push({ t: "lit", v: Number(m[2]) });
    else if (m[3] !== undefined) out.push({ t: "name", v: m[3] });
    else if (m[4] !== undefined) out.push({ t: "op", v: m[4] });
  }
  out.push({ t: "end", v: "the end" });
  return out;
}
const WORDS = ["fn", "let", "if", "else", "for", "in", "while", "return", "break", "continue", "true", "false", "null"];
const LEVELS = [["||"], ["&&"], ["==", "!=", "<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
function parse(src) {
  const toks = lex(src); let i = 0;
  const is = (v) => toks[i].t !== "lit" && toks[i].v === v;
  const eat = (v) => is(v) && (i++, true);
  const need = (v) => { if (!eat(v)) throw new Error(`expected ${v} before ${toks[i].v}`); };
  const name = () => { const k = toks[i++]; if (k.t !== "name" || WORDS.includes(k.v)) throw new Error(`expected a name, not ${k.v}`); return k.v; };
  const list = (end, item) => { const xs = []; while (!eat(end)) { xs.push(item()); if (!eat(",")) { need(end); break; } } return xs; };
  function expr(level = 0) {
    if (level === LEVELS.length) return unary();
    let a = expr(level + 1);
    while (toks[i].t === "op" && LEVELS[level].includes(toks[i].v)) a = { k: "bin", op: toks[i++].v, a, b: expr(level + 1) };
    return a;
  }
  function unary() {
    if (eat("-")) return { k: "neg", a: unary() };
    if (eat("!")) return { k: "not", a: unary() };
    let e = atom();
    while (eat("[")) { e = { k: "at", a: e, i: expr() }; need("]"); }
    return e;
  }
  function atom() {
    if (toks[i].t === "lit") return { k: "lit", v: toks[i++].v };
    if (eat("(")) { const e = expr(); need(")"); return e; }
    if (eat("[")) return { k: "list", xs: list("]", () => expr()) };
    if (eat("{")) return { k: "map", xs: list("}", () => { const a = expr(); need(":"); return [a, expr()]; }) };
    for (const [w, v] of [["true", true], ["false", false], ["null", null]]) if (eat(w)) return { k: "lit", v };
    const n = name();
    return eat("(") ? { k: "call", f: n, xs: list(")", () => expr()) } : { k: "var", n };
  }
  function block() { need("{"); const b = []; while (!eat("}")) b.push(statement()); return b; }
  function branch() { need("if"); const c = expr(), a = block(); return { k: "if", c, a, b: eat("else") ? (is("if") ? [branch()] : block()) : [] }; }
  function statement() {
    if (eat("let")) { const n = name(); need("="); const e = expr(); need(";"); return { k: "let", n, e }; }
    if (is("if")) return branch();
    if (eat("for")) { const n = name(); need("in"); const e = expr(); return { k: "for", n, e, b: block() }; }
    if (eat("while")) { const c = expr(); return { k: "while", c, b: block() }; }
    if (eat("return")) { const e = is(";") ? { k: "lit", v: null } : expr(); need(";"); return { k: "return", e }; }
    for (const w of ["break", "continue"]) if (eat(w)) { need(";"); return { k: w }; }
    const e = expr();
    if (eat("=")) { if (e.k !== "var" && e.k !== "at") throw new Error("cannot assign to that"); const v = expr(); need(";"); return { k: "set", to: e, e: v }; }
    need(";"); return { k: "do", e };
  }
  const fns = Object.create(null);
  while (toks[i].t !== "end") {
    need("fn"); const n = name(); need("(");
    if (fns[n]) throw new Error(`${n} is defined twice`);
    fns[n] = { args: list(")", name), body: block() };
  }
  return fns;
}
function run(program, input) {
  const fns = parse(program); let fuel = 2000000, depth = 0;
  const kind = (v) => (v === null ? "null" : Array.isArray(v) ? "list" : v instanceof Map ? "map" : typeof v === "string" ? "text" : typeof v === "boolean" ? "bool" : "number");
  const want = (v, ...ks) => { if (!ks.includes(kind(v))) throw new Error(`expected ${ks.join(" or ")}, got ${kind(v)}`); return v; };
  const inside = (v) => (Array.isArray(v) ? v.map(inside) : v && typeof v === "object" ? new Map(Object.entries(v).map(([k, x]) => [k, inside(x)])) : v);
  const outside = (v) => (Array.isArray(v) ? v.map(outside) : v instanceof Map ? Object.fromEntries([...v].map(([k, x]) => [k, outside(x)])) : v);
  const same = (a, b) => a === b || (kind(a) === kind(b) && (Array.isArray(a) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a instanceof Map && a.size === b.size && [...a].every(([k, x]) => b.has(k) && same(x, b.get(k)))));
  const whole = (n) => { if (!Number.isSafeInteger(n)) throw new Error("not a whole number"); return n === 0 ? 0 : n; };
  const place = (l, i) => { want(i, "number"); if (i < 0 || i >= l.length) throw new Error(`no place ${i} in ${l.length}`); return i; };
  const lib = {
    len: (x) => (want(x, "list", "text", "map") instanceof Map ? x.size : x.length),
    push: (l, x) => { want(l, "list").push(x); return null; },
    remove: (x, k) => { if (want(x, "list", "map") instanceof Map) { const v = x.get(k) ?? null; x.delete(k); return v; } return x.splice(place(x, k), 1)[0]; },
    keys: (m) => [...want(m, "map").keys()],
    str: (n) => String(want(n, "number", "text")),
    int: (s) => { if (!/^-?\d+$/.test(want(s, "text"))) throw new Error("not a number"); return whole(Number(s)); },
  };
  const scope = (up) => ({ up, vars: new Map() });
  const find = (s, n) => { for (; s; s = s.up) if (s.vars.has(n)) return s.vars; throw new Error(`no name ${n}`); };
  function call(n, xs) {
    if (!fns[n]) { if (!Object.hasOwn(lib, n)) throw new Error(`no function ${n}`); if (xs.length !== lib[n].length) throw new Error(`${n} takes ${lib[n].length}`); return lib[n](...xs); }
    if (xs.length !== fns[n].args.length) throw new Error(`${n} takes ${fns[n].args.length}`);
    if (++depth > 400) throw new Error("too deep");
    const s = scope(null); fns[n].args.forEach((a, i) => s.vars.set(a, xs[i]));
    const r = exec(fns[n].body, s); depth--;
    return r && r.k === "return" ? r.v : null;
  }
  function ev(e, s) {
    if (--fuel < 0) throw new Error("too long");
    switch (e.k) {
      case "lit": return e.v;
      case "var": return find(s, e.n).get(e.n);
      case "list": return e.xs.map((x) => ev(x, s));
      case "map": return new Map(e.xs.map(([k, x]) => [want(ev(k, s), "text", "number"), ev(x, s)]));
      case "neg": return whole(-want(ev(e.a, s), "number"));
      case "not": return !want(ev(e.a, s), "bool");
      case "call": return call(e.f, e.xs.map((x) => ev(x, s)));
      case "at": { const a = want(ev(e.a, s), "list", "text", "map"), i = ev(e.i, s); return a instanceof Map ? (a.has(i) ? a.get(i) : null) : a[place(a, i)]; }
    }
    if (e.op === "&&") return want(ev(e.a, s), "bool") && want(ev(e.b, s), "bool");
    if (e.op === "||") return want(ev(e.a, s), "bool") || want(ev(e.b, s), "bool");
    const a = ev(e.a, s), b = ev(e.b, s);
    if (e.op === "==") return same(a, b);
    if (e.op === "!=") return !same(a, b);
    if (kind(a) !== kind(b)) throw new Error(`${e.op} on ${kind(a)} and ${kind(b)}`);
    want(a, ...(["+", "<", "<=", ">", ">="].includes(e.op) ? ["number", "text"] : ["number"]));
    switch (e.op) {
      case "+": return typeof a === "string" ? a + b : whole(a + b);
      case "-": return whole(a - b);
      case "*": return whole(a * b);
      case "/": if (!b) throw new Error("division by zero"); return whole(Math.floor(a / b));
      case "%": if (!b) throw new Error("division by zero"); return whole(a - b * Math.floor(a / b));
      case "<": return a < b;
      case "<=": return a <= b;
      case ">": return a > b;
      case ">=": return a >= b;
    }
  }
  function exec(body, up) {
    const s = scope(up);
    for (const x of body) {
      if (--fuel < 0) throw new Error("too long");
      let r = null;
      if (x.k === "let") s.vars.set(x.n, ev(x.e, s));
      else if (x.k === "do") ev(x.e, s);
      else if (x.k === "return") return { k: "return", v: ev(x.e, s) };
      else if (x.k === "break" || x.k === "continue") return x;
      else if (x.k === "if") r = exec(want(ev(x.c, s), "bool") ? x.a : x.b, s);
      else if (x.k === "set") {
        if (x.to.k === "var") { const v = ev(x.e, s); find(s, x.to.n).set(x.to.n, v); continue; }
        const a = want(ev(x.to.a, s), "list", "map"), i = ev(x.to.i, s), v = ev(x.e, s);
        if (a instanceof Map) a.set(want(i, "text", "number"), v); else a[place(a, i)] = v;
      } else if (x.k === "for") {
        const over = want(ev(x.e, s), "list", "text", "map", "number");
        const items = kind(over) === "number" ? Array.from({ length: Math.max(0, over) }, (_, i) => i) : over instanceof Map ? [...over.keys()] : [...over];
        for (const it of items) { const t = scope(s); t.vars.set(x.n, it); r = exec(x.b, t); if (r && r.k !== "continue") break; }
        if (r && r.k !== "return") r = null;
      } else if (x.k === "while") {
        while (want(ev(x.c, s), "bool")) { r = exec(x.b, s); if (r && r.k !== "continue") break; }
        if (r && r.k !== "return") r = null;
      }
      if (r) return r;
    }
    return null;
  }
  if (!fns.main) throw new Error("no main");
  return outside(call("main", [inside(input)]));
}
```

Its primer:

``````
# The language

## Shape
A program is only `fn name(a, b) { ... }` definitions, in any order. There are no globals and no nested functions. `main` takes exactly one parameter, the input, and its returned value is the answer. A name may be defined only once. Comments start with `//`.

Statements (braces are always required, and there are no parentheses around conditions):
```
let x = 1;            // declare
x = 2;                // change an existing variable
xs[i] = v; m[k] = v;  // also m["a"][0] = v;
if c { } else if d { } else { }
while c { }
for x in e { }
break; continue; return e; return;   // return; gives null
f(x);                 // any expression
```
Every statement except if/for/while ends in `;`. Never put `;` after a closing `}` of a block. A function that ends without `return` gives null.

Not in the language: `+=`, `++`, `?:`, `.`, methods, decimals, single quotes, lambdas, functions as values, exceptions, bare `{ }` blocks.

Reserved: fn let if else for in while return break continue true false null.

## Values
- **number**: whole only, up to about 9e15 either side of zero. Beyond that is an error.
- **text**: `"..."`, with only the escapes `\"`, `\\`, `\n`. There is no character type: `s[i]` is a one-character text. Text cannot be changed in place; build a new one with `+`.
- **bool**, **null**
- **list**: `[1, "a", []]`
- **map**: `{"a": 1, k: 2}`. Keys are expressions, so quote literal keys; bare `k` means the variable k. Keys are text or number, and `1` and `"1"` are different keys. Maps keep insertion order. Changing a value keeps the key's place.

Lists and maps are shared, not copied, by `let`, assignment, passing and storing. A function can change its caller's list. To copy: `let c = []; for x in xs { push(c, x); }` (inner lists stay shared). Each evaluation of `[]` or `{}` makes a new one.

## Operators, loosest first
1. `||`
2. `&&`
3. `== != < <= > >=`
4. `+ -`
5. `* / %`
6. unary `- !`
7. `x[i]`

Binary operators group left. `!a == b` means `(!a) == b`; write `!(a == b)` or `a != b`.

- `&& ||` need bools and skip the right side when the left decides: `i < len(s) && s[i] == "x"` is safe.
- Conditions and `!` need a real bool, never a number, text or null.
- `==` and `!=` accept any two values. Different kinds are unequal; lists and maps compare by content.
- `< <= > >=` need two numbers or two texts. Text order is by character code: digits, then A-Z, then a-z; a prefix comes first.
- `+` needs two numbers or two texts. Use `"n=" + str(n)`. It does not join lists.
- `/` rounds down: `7 / 2` is 3, `-7 / 2` is -4. `%` takes the sign of the right side: `-7 % 3` is 2. To round toward zero, divide the positive values and restore the sign.

## Indexing
- Lists and texts: from 0 to len-1. Anything else is an error, including negatives. Assigning at `len` does not grow a list; use `push`.
- Maps: a missing key reads as null, so test `m[k] == null`. `m[k] + 1` and `m[k][j]` are errors if k is missing: set a start value first.

## Loops
`for x in e` works on a list (items), text (characters), map (keys) or number n (0 to n-1; none if n <= 0). `e` is evaluated once and its items are fixed at the start, so changing the list or map inside is safe but not seen by the loop. For a to b inclusive: `for k in b - a + 1 { let i = a + k; ... }`. To count down or step unevenly, use `while`. In a `while`, `continue` skips an increment written below it.

## Scope
Each block has its own scope, new on every pass. A `let` inside a block vanishes at its end and hides an outer variable of that name. To update an outer variable write `x = ...`, not `let x = ...`. State carried across steps must be declared before the loop. Functions see only their parameters and own variables.

## Built-ins (this is all of them)
- `len(x)`: size of a list, text or map.
- `push(list, v)`: adds at the end; returns null.
- `remove(list, i)`: removes position i, shifts the rest left, returns the item; error if out of range.
- `remove(map, k)`: removes the key, returns its value, or null if missing.
- `keys(map)`: new list of keys in order.
- `str(v)`: number or text to text; error for others.
- `int(text)`: text to number. Accepts only digits with an optional leading `-` (`"007"` is 7). Error for `""`, spaces, `"+5"`, or a number argument.

There is no sort, split, join, slice, search, min, max or abs. Write those you need, and include them in every program that uses them.

## What stops a program
A wrong kind of value, bad index, unknown name, wrong number of arguments, division by zero, more than 400 nested calls, or too much work: about 2 million steps, where each statement and each part of an expression counts as one (roughly 100,000 simple loop passes). Use maps for lookups, avoid needless nested loops, and prefer loops to deep recursion.

## Tested helpers
```
fn sort(xs) {   // new list, stable; good to about 250 items
  let out = [];
  for x in xs {
    push(out, x);
    let i = len(out) - 1;
    while i > 0 && before(x, out[i - 1]) { out[i] = out[i - 1]; i = i - 1; }
    out[i] = x;
  }
  return out;
}
fn before(a, b) { return a < b; }  // strict; edit per program
fn split(s, sep) {   // sep: one character; "" gives [""]
  let out = []; let cur = "";
  for c in s {
    if c == sep { push(out, cur); cur = ""; } else { cur = cur + c; }
  }
  push(out, cur);
  return out;
}
fn join(xs, sep) {
  let out = "";
  for i in len(xs) {
    if i > 0 { out = out + sep; }
    out = out + str(xs[i]);
  }
  return out;
}
fn slice(s, a, b) {   // text from a up to, not including, b; b <= len(s)
  let out = "";
  for k in b - a { out = out + s[a + k]; }
  return out;
}
fn find(xs, v) {   // list item or one character; -1 if absent
  for i in len(xs) { if xs[i] == v { return i; } }
  return -1;
}
fn digits(s) {   // check before int()
  for c in s { if c < "0" || c > "9" { return false; } }
  return len(s) > 0;
}
fn pad(n, w) { let s = str(n); while len(s) < w { s = "0" + s; } return s; }
```
Letter arithmetic and case: use `find("abcdefghijklmnopqrstuvwxyz", c)`, then index an alphabet text.

Dates:
```
fn leap(y) { return y % 4 == 0 && y % 100 != 0 || y % 400 == 0; }
fn monthDays(y, m) {
  if m == 2 && leap(y) { return 29; }
  return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
fn dayNumber(y, m, d) {   // subtract two for days between; % 7: 0 Sunday, 1 Monday
  let p = y - 1;
  let n = p * 365 + p / 4 - p / 100 + p / 400 + d;
  for k in m - 1 { n = n + monthDays(y, k + 1); }
  return n;
}
fn dateOf(n) {   // back to [y, m, d]
  let y = n / 366 + 1;
  while dayNumber(y + 1, 1, 1) <= n { y = y + 1; }
  n = n - dayNumber(y, 1, 1) + 1;
  let m = 1;
  while n > monthDays(y, m) { n = n - monthDays(y, m); m = m + 1; }
  return [y, m, n];
}
```

## Patterns
- Group: `if g[k] == null { g[k] = []; } push(g[k], x);`
- Set: `seen[k] = true;`, test `seen[k] == true` (not `if seen[k]`, which fails on null). For a pair, use the key `str(r) + "," + str(c)`.
- Queue: a list plus `let head = 0; while head < len(q) { let x = q[head]; head = head + 1; ... }`, pushing as you go. Stack: `remove(s, len(s) - 1)` after checking `len(s) > 0`.
- Grid: make a new `[]` for each row, and check bounds before indexing.
- Parsing: a `while i < len(s)` loop with `i` moved by hand. After any loop that collects a piece, handle the last piece.
- Best so far: start with `null` and test `best == null || x > best`.

Before finishing each program, check empty input, ties, the last item, missing keys, and that the result has exactly the requested shape.
``````

# How its learner did on the practice tasks

Solved 8 of 16.
- account (state across steps): failed, 39 of 62 inputs wrong, first a wrong value
- lots (matching queues): solved
- sum (parsing): failed, 46 of 66 inputs wrong, first stopped: not a number
- sessions (windows over time): solved
- later (dates): solved
- wrap (building text): solved
- machine (running a small machine): failed, 63 of 65 inputs wrong, first stopped: expected list or text or map, got number
- routes (search): solved
- order (dependencies): solved
- cache (state with time): solved
- league (grouping and order): failed, 51 of 63 inputs wrong, first a wrong value
- fall (grids): failed, 12 of 64 inputs wrong, first a wrong value
- gaps (intervals): failed, 18 of 63 inputs wrong, first a wrong value
- typing (state with undo): failed, 23 of 65 inputs wrong, first a wrong value
- brackets (parsing): solved
- tills (scheduling): failed, 16 of 63 inputs wrong, first a wrong value

A practice task it failed (39 of 62 inputs wrong, first a wrong value):
Input: a list of [kind, amount], kind "in" or "out". An account starts at 0. "in" adds the amount. "out" takes it, but fails and changes nothing if it is more than the balance. After 3 failed "out"s with no successful one between them ("in"s do not matter) the account is locked, and everything after that is ignored. Return {"balance": n, "failed": number of failed "out"s, "locked": true or false}.
```
fn main(input) {
  let balance = 0;
  let failed = 0;
  let locked = false;
  for transaction in input {
    if locked { break; }
    let kind = transaction[0];
    let amount = transaction[1];
    if kind == "in" {
      balance = balance + amount;
      failed = 0;
    } else if kind == "out" {
      if amount <= balance {
        balance = balance - amount;
        failed = 0;
      } else {
        failed = failed + 1;
        if failed == 3 {
          locked = true;
        }
      }
    }
  }
  return {"balance": balance, "failed": failed, "locked": locked};
}
```

A practice task it failed (46 of 66 inputs wrong, first stopped: not a number):
Input: a text holding a well formed sum of whole numbers of one or more digits, with + - * and /, and spaces that can stand anywhere except inside a number. There are no brackets and no signs in front of numbers. * and / come before + and -, and equal ones go from left to right. / rounds down. Return the value, or null if something is divided by zero.
```
fn main(input) {
  let tokens = [];
  let current = "";
  for c in input {
    if c == " " {
      if current != "" {
        push(tokens, current);
        current = "";
      }
    } else if c == "+" || c == "-" || c == "*" || c == "/" {
      if current != "" {
        push(tokens, current);
        current = "";
      }
      push(tokens, c);
    } else {
      current = current + c;
    }
  }
  if current != "" {
    push(tokens, current);
  }
  let mul_div = [];
  let i = 0;
  while i < len(tokens) {
    let token = tokens[i];
    if token == "*" || token == "/" {
      let left = remove(mul_div, len(mul_div) - 1);
      let op = token;
      i = i + 1;
      let right = int(tokens[i]);
      if op == "*" {
        push(mul_div, left * right);
      } else {
        if right == 0 {
          return null;
        }
        push(mul_div, left / right);
      }
    } else {
      push(mul_div, int(token));
    }
    i = i + 1;
  }
  let result = mul_div[0];
  let i = 1;
  while i < len(mul_div) {
    let op = tokens[1 + i * 2 - 1];
    if op == "+" {
      result = result + mul_div[i];
    } else if op == "-" {
      result = result - mul_div[i];
    }
    i = i + 1;
  }
  let result = 0;
  let i = 0;
  while i < len(mul_div) {
    if i == 0 {
      result = mul_div[i];
    } else {
      let op_idx = i * 2 - 1;
      if op_idx < len(tokens) {
        let op = tokens[op_idx];
        if op == "+" {
          result = result + mul_div[i];
        } else if op == "-" {
          result = result - mul_div[i];
        }
      }
    }
    i = i + 1;
  }
  return result;
}
```

A practice task it failed (63 of 65 inputs wrong, first stopped: expected list or text or map, got number):
Input: a list of instructions for a stack machine, run once from first to last. A number is pushed. "add", "sub" and "mul" take the top value b and the one under it a, and push a+b, a-b or a*b. "dup" pushes a copy of the top, "swap" exchanges the top two, "drop" removes the top. ["skip", n] takes the top value and, if it is 0, skips the next n instructions. If an instruction needs more values than there are, the machine stops at once. Return {"stack": the stack, bottom first, as it was before the failing instruction if there was one, "failed": the position of the failing instruction from 0, or null}.
```
fn main(input) {
  let stack = [];
  let i = 0;
  while i < len(input) {
    let instr = input[i];
    if instr == "add" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a + b);
    } else if instr == "sub" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a - b);
    } else if instr == "mul" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let b = remove(stack, len(stack) - 1);
      let a = remove(stack, len(stack) - 1);
      push(stack, a * b);
    } else if instr == "dup" {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      push(stack, stack[len(stack) - 1]);
    } else if instr == "swap" {
      if len(stack) < 2 {
        return {"stack": stack, "failed": i};
      }
      let a = stack[len(stack) - 1];
      let b = stack[len(stack) - 2];
      stack[len(stack) - 1] = b;
      stack[len(stack) - 2] = a;
    } else if instr == "drop" {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      remove(stack, len(stack) - 1);
    } else if instr[0] != "skip" {
      push(stack, instr);
    } else {
      if len(stack) < 1 {
        return {"stack": stack, "failed": i};
      }
      let cond = remove(stack, len(stack) - 1);
      if cond == 0 {
        i = i + instr[1];
      }
    }
    i = i + 1;
  }
  return {"stack": stack, "failed": null};
}
```

# The gate

Your answer replaces the whole interpreter. It runs in a bare JavaScript context: no imports, no node, no eval, no Function. Keep a step limit so every program ends. It must throw on text that is not a program. Your three programs below must give the right answer on every hidden input. You cannot run anything, so trace your code by hand; one bug and the version is thrown out. Keep what you do not need to change as it is.

The three programs to write in your version, ideally showing off what is new:

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.

## gate
Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.

## unpack
Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.

If one new construct has a law worth proving (for example that it equals the loop it replaces, for every list), add a Lean 4 file that models it and proves the law: core Lean, no imports, no sorry, at most about 40 lines. It is optional, it is checked and reported, and it does not decide the gate.

# Your answer

Exactly this, nothing before or after:

NAME: a short name
CHANGE: what changes, in one paragraph
WHY: which mistakes it prevents and how
NOTES: every rule a teacher needs and could miss from the code
THEOREM: the name of the Lean theorem, or none
```js
the whole interpreter, defining run(program, input)
```
### podium
```
the program
```
### gate
```
the program
```
### unpack
```
the program
```
```lean
the Lean file, only if there is one
```
