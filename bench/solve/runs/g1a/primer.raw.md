# Primer

## Layout
Start every program with `#` lines, then code:
- `# rules:` one line per rule: what changes AND what stays unchanged, copying exact words ("more than", "at least", "in a row").
- `# state:` each variable, its start value, and the only events that change or reset it.
- `# edges:` empty input, ties, last item, exact limits.
- `# trace:` one example followed step by step to its answer. If it disagrees with a rule, write the corrected rule on the next `#` line before coding.

`#` and `//` start comments, so `//` is NOT division.

## Structure
- Top level holds only `fn name(a, b) { ... }` and `let NAME = value` (globals). `main(input)` returns the answer. No `return` gives null.
- `;` is optional at a line end or before `}`; two statements on one line need it. A `(` or `[` continuing an expression must be on the same line as what it follows.
- `let x = e` or `x = e`. One variable per `let`, or `let a, b = 1, 2`. `let [a, b] = pair` unpacks. A variable belongs to the whole function: a `let x` in an inner block is the same x. Loop variables and parameters live only in their loop or function. Reading a name never set is an error.
- Functions may be defined inside functions, before use. There, `x = e` changes an existing outer or global x; `let x` makes a local one.
- `if c { } else if d { } else { }`, `while c { }`, `for x in e { }`, `break`, `continue`, `return e`. `+= -= *= /= %=`, `x++`, `x--` are statements only. Swap: `[a, b] = [b, a]`.
- `for x in e`: list items, text characters, map keys, or 0 to n-1 for a number; null loops zero times. Items are fixed at the start.
- `for a, b in e` UNPACKS each item (on a map: key, value). It does not give positions; for those use `for i, x in enumerate(xs)`, or `for i, [a, b] in enumerate(xs)`.
- Small functions: `x => x[1] * 2`, `(a, b) => a + b`, `([name, n]) => n` (unpacks one pair), `x => { ...; return y }`. To return a map: `x => ({a: x})`. Call functions only by name: not `fs[0](x)`; put it in a variable first.
- `x.f(y)` is `f(x, y)` for every function. Your function replaces a built-in of the same name.
- Reserved: fn let if else for in while return break continue true false null and or not.
- There are no decimals, regular expressions, `**`, `?.`, `...`, default parameters, template texts or try.

## Values
Whole number, text ("..." or '...', escapes \n \t \\ \" \'), true, false, null, list, map.
- `{name: 1}` and `{"name": 1}` both have the text key "name". For a variable's value: `{[k]: 1}` or `m[k] = 1`. `m.name` is `m["name"]`. Keys are numbers, texts or lists: `seen[[r, c]] = true`. A null key cannot be written. 1 and "1" are different keys; input map keys are always texts. Maps keep insertion order.
- Reading an absent key, a position outside a list or text, or an index on null gives null. Only a negative number written literally counts from the end: `xs[-1]`, `s[:-1]`. A computed negative index gives null.
- Slices `x[a:b]` exclude b and are clamped; slicing null is an error.
- `xs[i] = v` needs i inside the list or equal to len (appends); else error. Text cannot be changed in place.
- Lists and maps are SHARED by assignment, storing and passing. `copy(x)` is a deep snapshot. Grid: `map(range(h), r => repeat([0], w))`; `repeat([row], h)` would share one row.

## Operators, loosest first
`c ? a : b`; `??` (right side if left is null); `||`/`or`; `&&`/`and`; `!`/`not`; `== != < <= > >= in`, `not in`; `+ -`; `* / %`; unary `-`; index, call, dot.
- `??` is very loose: write `(m[k] ?? 0) + 1`.
- `!a == b` means `!(a == b)`. Comparisons chain: `a <= x < b`.
- False: false, null, 0, "", [], {}. `and` gives true or false; `a or b` gives a if it counts as true, else b. If 0 is a real value, test `!= null`.
- `==` compares by content. `<` and the like need the same kind; with null they are false. Text orders by character code (A-Z before a-z), lists item by item.
- null in `+` gives the other side; in `- * / %` it is 0. So `m[k] += 1`, `m[a][b] += 1` and `push(m[k], x)` work for new keys. Return `m[k] ?? 0` where 0 is meant.
- `+` with a text makes text; list + list makes a new list. true/false in arithmetic is an error: use `c ? 1 : 0`.
- `/` rounds down, `%` takes the sign of the right side. Round up (b > 0): `(a + b - 1) / b`. Two decimals from hundredths, n >= 0: `n / 100 + "." + pad(n % 100, 2)`.

## Built-ins
**Lists**: len; push(l,x); pop(l) last, shift(l) first (null if empty); insert(l,i,x); remove(l,i) by POSITION; reverse; unique; sum(l) or sum(l,f); min/max of a list or several arguments (null if empty, nulls skipped); min(l,f), max(l,f) give the ITEM with least/greatest f, first on ties; map(l,f), filter(l,f); reduce(l,f,start) with f(acc,x); any(l,f), all(l,f); count(l, value or f); find(l, value or f) position or -1; has(l,x) same as `x in l`; enumerate; zip(a,b) stops at the shorter; group(l,f) map from f(x) to list of items; range(n), range(a,b), range(a,b,-1) (b excluded); repeat(l,n); copy.
- In map, filter, find and count, f may take (item, position).
- These also accept a text (its characters), but map, filter, sort and unique return a list: join it.

**sort(l)** is stable and returns a NEW list; alone as a statement, `sort(l)` or `reverse(l)` changes l itself. `sort(l, x => [-x.points, x.name])` sorts by keys. Minus reverses numbers; `desc(v)` reverses texts too. A two-parameter function is a comparison (a-b, or true if a goes first). Maps cannot be ordered without a key function.

**Maps**: keys(m), values(m), entries(m) as [key, value], has(m,k) same as `k in m`, get(m,k,default), remove(m,k), len(m).

**Text**: str(v); int(t) (outer spaces and a sign allowed; null if not a whole number); split(t,sep), split(t) on runs of spaces with no empty pieces; join(l,sep); chars(t); replace(t,a,b) every occurrence; upper, lower, trim, reverse; starts(t,p), ends(t,p), find(t,p), count(t,p), `p in t`; repeat(t,n); pad(v,w) zeros on the left, pad(v,w," "), padr(v,w) spaces on the right; ord, chr; isdigit, isalpha, isalnum, isupper, islower, isspace (every character fits; false for "" and null). split("", ",") is [""].

**Other**: abs; kind(v) gives "null", "bool", "number", "text", "list", "map" or "function".

**Dates**: days("2024-03-01") or days(y,m,d) gives a day number, null if no such date; subtract for days between. date(n) gives "YYYY-MM-DD"; ymd(n or text) gives [y,m,d]; weekday(n or text) 1 Monday to 7 Sunday; monthdays(y,m); leap(y). minutes("09:30") is 570 (null if misshapen; does not check hour or minute limits); clock(570) is "09:30", no wrap: use `% 1440`.

## Errors that stop a program
Division by zero; text in arithmetic other than `+`; ordering different kinds with `<`; text functions on null (upper, trim, split); remove at a missing position; unknown names; too few arguments to a built-in (your own functions get null); numbers beyond about 9e15; more than 400 nested calls; about 3 million steps (each small operation counts). For large searches use a queue, not recursion.

## Patterns
Shortest path on a list of texts (outside the grid reads as null, so it needs no test):
```
fn walk(grid, start, goal) {
  let dist = {[start]: 0}
  let queue = [start]
  let head = 0
  while head < len(queue) {
    let cell = queue[head]
    head += 1
    if cell == goal { return dist[cell] }
    for dr, dc in [[0, 1], [1, 0], [0, -1], [-1, 0]] {
      let r = cell[0] + dr
      let c = cell[1] + dc
      if grid[r][c] == "." and [r, c] not in dist {
        dist[[r, c]] = dist[cell] + 1
        push(queue, [r, c])
      }
    }
  }
  return null
}
```
Runs of equal items, with no leftover to flush at the end:
```
fn runs(xs) {
  let out = []
  for x in xs {
    if len(out) > 0 and out[-1][0] == x { out[-1][1] += 1 } else { push(out, [x, 1]) }
  }
  return out
}
```
Splitting text into numbers and signs:
```
fn tokens(s) {
  let out = []
  let i = 0
  while i < len(s) {
    let j = i
    while isdigit(s[j]) { j += 1 }
    if j > i {
      push(out, int(s[i:j]))
      i = j
    } else {
      if s[i] != " " { push(out, s[i]) }
      i += 1
    }
  }
  return out
}
```