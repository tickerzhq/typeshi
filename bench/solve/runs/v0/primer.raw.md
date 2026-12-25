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