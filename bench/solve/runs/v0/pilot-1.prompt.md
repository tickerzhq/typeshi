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

# Three worked programs

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.
```
fn main(input) {
  let total = {};
  for row in input {
    if total[row[0]] == null { total[row[0]] = 0; }
    total[row[0]] = total[row[0]] + row[1];
  }
  let out = [];
  for name in total {
    if total[name] > 0 {
      push(out, [name, total[name]]);
      let i = len(out) - 1;
      while i > 0 && before(out[i], out[i - 1]) {
        let t = out[i];
        out[i] = out[i - 1];
        out[i - 1] = t;
        i = i - 1;
      }
    }
  }
  return out;
}
fn before(a, b) { return a[1] > b[1] || a[1] == b[1] && a[0] < b[0]; }
```

## gate
Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.
```
fn main(input) {
  let open = false; let inside = 0; let wasted = 0; let last = "";
  for x in input {
    if x == "coin" {
      if open { wasted = wasted + 1; }
      open = true;
    } else if x == "push" {
      if open { inside = inside + 1; }
      open = false;
    } else if last == "kick" {
      return {"in": inside, "wasted": wasted, "broken": true};
    }
    last = x;
  }
  return {"in": inside, "wasted": wasted, "broken": false};
}
```

## unpack
Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.
```
fn main(input) {
  let digits = ""; let out = "";
  for c in input {
    if c >= "0" && c <= "9" { digits = digits + c; continue; }
    let n = 1;
    if digits != "" { n = int(digits); }
    for i in n { out = out + c; }
    digits = "";
  }
  if digits != "" { return null; }
  return out;
}
```

# Your task

Write 16 programs in the language above. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line `### name` (the task's name) and then one fenced block holding the whole program. Nothing else.

## account
Input: a list of [kind, amount], kind "in" or "out". An account starts at 0. "in" adds the amount. "out" takes it, but fails and changes nothing if it is more than the balance. After 3 failed "out"s with no successful one between them ("in"s do not matter) the account is locked, and everything after that is ignored. Return {"balance": n, "failed": number of failed "out"s, "locked": true or false}.
[["out",6],["in",4],["in",4],["out",4],["out",7],["out",4]] => {"balance":0,"failed":2,"locked":false}
[["out",4],["in",9],["out",6],["out",7],["out",5],["in",1],["in",2],["out",3],["out",1]] => {"balance":2,"failed":3,"locked":false}

## lots
Input: a list of trades [side, quantity, price], side "buy" or "sell". Each buy opens a lot. A sell takes from the oldest lots first, and each unit sold earns its sell price minus the price it was bought at. A sell of more than is held in all is ignored completely. Return {"profit": total earned, "lots": the lots left, oldest first, as [quantity, price]}.
[["buy",8,8],["buy",2,20],["sell",8,17],["sell",7,12],["buy",2,16]] => {"profit":72,"lots":[[2,20],[2,16]]}
[["sell",6,20],["sell",7,13],["buy",3,10],["buy",3,14],["buy",1,14],["buy",3,19],["buy",1,18]] => {"profit":0,"lots":[[3,10],[3,14],[1,14],[3,19],[1,18]]}

## sum
Input: a text holding a well formed sum of whole numbers of one or more digits, with + - * and /, and spaces that can stand anywhere except inside a number. There are no brackets and no signs in front of numbers. * and / come before + and -, and equal ones go from left to right. / rounds down. Return the value, or null if something is divided by zero.
"4+0 * 3/3" => 4
"13-0 + 0 * 0 * 2" => 13

## sessions
Input: a list of [second, value] in time order. A reading more than 10 seconds after the one before it starts a new session. Keep only the sessions with at least 3 readings. Return a list of [first second, last second, highest value, number of readings that have that highest value], one for each session kept.
[[10,2],[22,2],[34,0],[38,1],[42,0],[54,1],[58,-3],[60,-2],[70,-2]] => [[34,42,1,1],[54,70,1,1]]
[[12,1],[22,-1],[32,-2],[34,0],[36,-3],[40,-2],[42,-3],[53,4],[54,1],[63,2],[67,-1],[77,0]] => [[12,42,1,1],[53,77,4,1]]

## later
Input: {"date": [year, month, day], "days": n}. Return the date n days later, or earlier when n is negative, as [year, month, day]. Leap years are those divisible by 4, except hundreds not divisible by 400.
{"date":[2100,8,6],"days":94} => [2100,11,8]
{"date":[2000,8,25],"days":29} => [2000,9,23]

## wrap
Input: {"text": words separated by one or more spaces, "width": n}. Put the words on lines of at most n characters, as many on each line as fit, with one space between words. A word longer than n is cut into pieces of n characters, the last piece being what is left; it starts on a new line, and the next word goes after its last piece if it fits. Return the list of lines; no words gives an empty list.
{"text":"abc abcd ab abcde abc abcde","width":4} => ["abc","abcd","ab","abcd","e","abc","abcd","e"]
{"text":" a  abcde  abcd  ab  abcdefgh  abcdefghijklm  a  abcdefgh  a","width":8} => ["a abcde","abcd ab","abcdefgh","abcdefgh","ijklm a","abcdefgh","a"]

## machine
Input: a list of instructions for a stack machine, run once from first to last. A number is pushed. "add", "sub" and "mul" take the top value b and the one under it a, and push a+b, a-b or a*b. "dup" pushes a copy of the top, "swap" exchanges the top two, "drop" removes the top. ["skip", n] takes the top value and, if it is 0, skips the next n instructions. If an instruction needs more values than there are, the machine stops at once. Return {"stack": the stack, bottom first, as it was before the failing instruction if there was one, "failed": the position of the failing instruction from 0, or null}.
[4,3,4,"drop","drop","drop","dup","drop",1] => {"stack":[],"failed":6}
[1,0,["skip",3],"add",["skip",3],"dup","sub",0,"dup"] => {"stack":[1],"failed":6}

## routes
Input: {"roads": list of [a, b, cost], "from": a, "to": b}. Places are texts, roads run both ways, and costs are at least 1. Find the cheapest trip. Return {"cost": its cost, "roads": the smallest number of roads among the trips with that cost}, or null if there is no way. When "from" equals "to" both are 0.
{"roads":[["b","d",5],["b","a",1],["d","c",3],["a","d",6],["c","a",3],["c","b",1]],"from":"b","to":"a"} => {"cost":1,"roads":1}
{"roads":[["a","b",1],["c","a",5],["a","b",5],["c","b",3],["c","b",4],["b","a",6],["b","a",3]],"from":"c","to":"b"} => {"cost":3,"roads":1}

## order
Input: a record from job names to lists of the jobs each one needs done first. Return the list of all jobs in an order that respects this, always taking next the job that comes first in alphabetical order among those whose needs are all done. A needed job that is not itself a key in the record makes the whole thing impossible, and so do jobs that wait on each other in a circle: return null then.
{"a":[],"c":["a"]} => ["a","c"]
{"b":[],"d":[],"f":["d"],"a":["d"]} => ["b","d","a","f"]

## cache
Input: {"room": n, "steps": list of steps}. A store holds at most n keys, n at least 1. Each step starts with the second it happens at; seconds never go down. [t, "set", key, value, life] stores the value; from second t+life on the key is gone. Setting a key that is there replaces its value and life. [t, "get", key] answers the value, or null if the key is not there. When a new key is set and n keys are there, the key set or got longest ago is thrown out first; keys that are gone take no room. Return the answers to every "get", in order.
{"room":2,"steps":[[1,"get","a"],[3,"set","b",4,6],[5,"get","c"],[5,"set","d",5,20],[7,"set","d",3,20],[8,"get","b"],[9,"set","b",6,20],[12,"get","a"],[14,"get","c"]]} => [null,null,4,null,null]
{"room":1,"steps":[[0,"get","d"],[2,"set","d",6,6],[5,"set","c",7,3],[6,"get","b"],[8,"get","d"],[10,"set","a",1,6],[11,"get","c"],[12,"set","a",4,3],[13,"get","b"],[14,"set","b",1,20],[17,"get","c"]]} => [null,null,null,null,null,null]

## league
Input: a list of games [team, team, goals of the first, goals of the second]. A win gives 3 points, a draw 1. Order the teams by points, then by goals scored minus goals let in, then by goals scored, highest first each time, then by name. Return a list of [place, team, points]. Teams equal on everything but name share a place, and the next different team gets the place it would have had anyway (1, 2, 2, 4).
[["cork","ajax",2,0],["cork","brno",0,2],["cork","ajax",0,1]] => [[1,"brno",3],[2,"cork",3],[3,"ajax",3]]
[["brno","eton",1,1],["cork","eton",0,2],["ajax","cork",1,0],["cork","dyn",0,2]] => [[1,"eton",4],[2,"dyn",3],[3,"ajax",3],[4,"brno",1],[5,"cork",0]]

## fall
Input: a list of texts of equal length, the rows of a grid from the top. "." is empty, "#" a wall, "o" a stone. Every stone falls straight down until it rests on the bottom, a wall or another stone; walls stay. Then every row in which each cell is a stone or a wall, and at least one is a stone, is cleared: its stones become empty (its walls stay, and nothing falls again). Return {"rows": the rows after that, "cleared": number of stones removed}.
[".o..","#.o."] => {"rows":["....","#oo."],"cleared":0}
[".o","o.","..",".#"] => {"rows":["..","..",".o",".#"],"cleared":1}

## gaps
Input: {"from": a, "to": b, "busy": list of [start, end]}. Times are minutes, a is less than b, and each busy time has its start before its end; they come in any order, can overlap, and can stick out of the day from a to b. Return the free times inside the day as a list of [start, end] in order, leaving out free times shorter than 5 minutes.
{"from":0,"to":41,"busy":[[45,56],[55,63]]} => [[0,41]]
{"from":10,"to":58,"busy":[[1,21],[68,78],[34,43]]} => [[21,34],[43,58]]

## typing
Input: a list of keys. A text starts empty. A key of one character is added at the end. "back" removes the last character, if there is one. "clear" empties the text. "undo" goes back to the text as it was before the last key that changed it and has not been undone; several undos walk further back. "redo" goes forward again over the last undone change, unless a key has changed the text since that undo. Keys that change nothing are not remembered. Return {"text": the text, "undos": how many more undos would do something}.
["redo","back","undo","a","clear","a","b","b","a"] => {"text":"abba","undos":6}
["b","back","c","back","clear","undo","undo","a","redo","clear","undo"] => {"text":"a","undos":3}

## brackets
Input: a text. "(", "[" and "{" open, and ")", "]" and "}" close; every closing bracket must match the latest one still open. Text between two single quotes is a string, and brackets in it do not count. Return {"ok": true or false, "at": the position (from 0) of the first closing bracket that does not match; or, if there is none, of the opening quote of a string that never ends; or, if there is none, of the first opened bracket that is never closed; or null, "deep": the largest number of brackets open at once before that position, or in the whole text when ok}. When the fault is an opening quote or a bracket never closed, "deep" is over the whole text.
"{()}" => {"ok":true,"at":null,"deep":2}
"{{(a[])a}'x)'a}" => {"ok":true,"at":null,"deep":4}

## tills
Input: {"tills": n, "people": list of [arrives, minutes]}, in order of arrival. Everyone stands in one line. The person in front goes to a till as soon as one is free, to the free one with the lowest number (tills are numbered from 1), and stays there for their minutes; a till is free again at the minute it is done. Return {"starts": list of [till, start minute] for each person in order, "longest": the longest anyone waited, "idle": the first till that served nobody, or null}.
{"tills":3,"people":[[0,1],[0,4],[4,7],[6,1]]} => {"starts":[[1,0],[2,0],[1,4],[2,6]],"longest":0,"idle":3}
{"tills":2,"people":[[1,7],[5,9],[9,8],[9,2],[10,9]]} => {"starts":[[1,1],[2,5],[1,9],[2,14],[2,16]],"longest":6,"idle":null}
