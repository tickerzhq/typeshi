# The language: primer

## Order of a program (use it every time)
1. `# rules:` one line per rule: what changes and what does NOT. Keep exact words such as "more than", "at least", "in a row".
2. `# state:` each variable, its start value, and the only events that change or reset it.
3. `# edges:` empty input, ties, exact limits, the last item.
4. `example INPUT -> OUTPUT`, one line per example in the task, copied exactly as plain values. No `#` in front: these lines are part of the program.
5. Helpers, then `fn main(input) { ... }`. The answer is what `main` returns.
6. `# check:` follow the harder example through the code step by step.
7. If the check finds a mistake, or the task has interacting rules or parsing, write a second complete `fn main(input)` below, from the rules again, built differently. Never write "fix the above".

The `main` with most examples right is used, the later on a tie; if it stops with an error, the next best runs. Each starts afresh. Put a helper above the `main` that uses it; redefining a helper affects only `main`s below. A syntax error in a helper loses the whole program.

## Form
- `#` starts a comment. Top level holds only `fn`, `example` and `let NAME = value` (a constant seen everywhere), each at the left margin.
- One statement per line, no semicolons. Always use braces; conditions need no parentheses.
- Statements: `let x = e`, `x = e`, `+= -= *=`, `if c { } else if d { } else { }`, `while c { }`, `for`, `break`, `continue` (innermost loop), `return e`. Unpack: `let a, b = pair`. Swap: `[a, b] = [b, a]`.
- A function without `return` gives null. Helpers do not see `main`'s variables: pass them. Lists and maps passed in can be changed by the helper.
- A variable lives in its whole function: a second `let x`, even in an inner block, sets the same x. Loop variables live only in their loop.
- Loops: `for x in e` goes over list items, text characters, map keys, or 0 to n-1 for a number. `for x at i in xs` adds the position i. `for a, b in pairs` unpacks each item; on a map it gives key, value. `range(a, b)` excludes b; `range(a, b, -1)` counts down. Items are fixed when the loop starts. Use `while` when the position must jump.
- Small functions: `x => x[1] * 2`, `(a, b) => a + b`. To return a map, wrap it: `x => ({"a": x})`.

## Values
- Whole number, text, true, false, null, list, map. No decimals. `/` rounds down; `%` takes the sign of the right side. Texts use `"..."` with `\n`, `\"`, `\\`.
- Maps: `{"a": 1}`. A bare name as key means that text; for a variable's value write `m[k] = v`. Keys are texts, numbers or lists: `seen[[r, c]] = true`. 1 and "1" are different keys, and keys of a map in the input are always texts: use `m[str(n)]`. Insertion order is kept.
- An absent key, a position outside a list or text (also a computed negative one), or an index on a number or null gives null. So `g[r - 1][c]` is safe off the edge.
- null is nothing in `+` and 0 in other arithmetic, so `m[k] += 1`, `m[a][b] += 1` and `push(m[k], x)` work for a new key. `<` and `>` with null are false. Return `m[k] ?? 0` where 0 is wanted.
- `xs[-1]` is the last item, but only a literal negative counts from the end. Slices: `x[a:b]`, b excluded, either end optional. Text cannot be changed in place. Writing to a list needs an existing position; grow it with `push`.
- Lists and maps are shared, not copied. Save a snapshot (undo, or before changing a grid) with `copy(x)`.
- False in a condition: false, null, 0, "", [], {}. When 0 or "" is a real value, test `!= null`.

## Operators
Loosest to tightest: `c ? a : b`, `??`, `or`, `and`, `not`, comparisons (`== != < <= > >= in`, `not in`), `+ -`, `* / %`.
- `??` is looser than arithmetic and comparison: write `(m[k] ?? 0) + 1`. Also put `( )` around `c ? a : b` inside a larger expression.
- `a <= x < b` works. `==` compares lists and maps by content. `+` joins lists, and joins texts (a number becomes text).
- `in`: item of a list, part of a text, key of a map.

## Built-ins
Where f is taken it gets ONE item: for pairs write `p => p[1]`, not `(k, v) => v`.
- Sorting: `sort(xs)` returns a new list, stable: `xs = sort(xs)`. `sort(xs, x => [-x[1], x[0]])` sorts by keys, first key first; minus means descending, for numbers and texts (not lists or bools). Text order is by character code: A-Z before a-z, "10" before "9". false sorts before true.
- Lists: len(x) (also text, map), push(l,x), pop(l) last or null, shift(l) first or null, insert(l,i,x), remove(l,i) by position, reverse(l) new list (also text), unique(l) keeps firsts, sum(l), min(l) and max(l) (null if empty), min(a,b), max(a,b), min(l,f) and max(l,f) the ITEM with least or greatest f (first on ties), map(l,f), filter(l,f), any(l,f), all(l,f), count(l, value or f), find(l, value or f) position or -1, group(l,f) map from key to list of items, grid(rows, cols, value).
- Maps: keys(m), values(m), entries(m) as [key, value] pairs, remove(m,k).
- Text: str(v), int(t) (null if not a whole number; accepts a sign), split(t,sep) (keeps empty parts; `split("", ",")` is `[""]`), split(t) on spaces (drops empties), join(l,sep), replace(t,a,b) every a, upper, lower, trim, starts(t,p), ends(t,p), repeat(t,n) (n below 1 gives ""), pad(v,w) zeros on the left, pad(v,w," ") spaces on the left, ord(c), chr(n). isdigit, isalpha, isupper, islower: true when every character fits; false for "", null and numbers. `find` and `count` also work on text.
- `tokens("12+ab (3)")` is `[12, "+", "ab", "(", 3, ")"]`: digit runs become numbers, letter runs texts, every other character stands alone, spaces are dropped. Test number tokens with `kind(t) == "number"`, not isdigit. "-5" gives "-", 5.
- kind(v) is "null", "bool", "number", "text", "list" or "map".
- Dates: days("2024-03-01") or days([y,m,d]) gives a day number, null if there is no such date; subtract for the days between. date(n) turns it back to text; ymd(v) gives [y,m,d]; weekday(v) is 1 Monday to 7 Sunday (v: day number or date text); monthdays(y,m); leap(y).
- Times: minutes("09:30") is 570 (null if misshapen; does not check that hours are under 24 or minutes under 60). clock(570) is "09:30"; it does not wrap, so use `clock(n % 1440)`.

## What stops a program
- Dividing by zero: test first.
- `<` between different kinds, such as a number and a text; convert with int first.
- Arithmetic on a bool, list or map, or on text except with `+`. To count matches use `count(l, f)`, not a sum of bools.
- A text built-in or a slice given null; `remove(l,i)` or a write outside the list; null as a key when writing; an unknown name.
- Numbers beyond about 9 * 10^15.
- About 3 million steps (each operation is a step) or 400 nested calls. For lookups use a map, not `in` on a long list.

## Patterns
Search with a list as a queue and a moving head, not deep recursion:
```
fn distances(g, start) {
  let dist = {}
  dist[start] = 0
  let queue = [start]
  let head = 0
  while head < len(queue) {
    let r, c = queue[head]
    head += 1
    for dr, dc in [[0, 1], [1, 0], [0, -1], [-1, 0]] {
      let p = [r + dr, c + dc]
      let cell = g[p[0]][p[1]]
      if cell != null and cell != "#" and p not in dist {
        dist[p] = dist[[r, c]] + 1
        push(queue, p)
      }
    }
  }
  return dist
}
```
Nested parsing: share the position in a map, `p = {"i": 0}`:
```
fn factor(ts, p) {
  let t = ts[p["i"]]
  p["i"] += 1
  if t != "(" { return t }
  let v = total(ts, p)
  p["i"] += 1
  return v
}
fn total(ts, p) {
  let v = factor(ts, p)
  while ts[p["i"]] in ["+", "-"] {
    let op = ts[p["i"]]
    p["i"] += 1
    let w = factor(ts, p)
    v = op == "+" ? v + w : v - w
  }
  return v
}
```
When runs or groups are collected in a loop, handle the last one after the loop ends.