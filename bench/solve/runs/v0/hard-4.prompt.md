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

Write 12 programs in the language above. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line `### name` (the task's name) and then one fenced block holding the whole program. Nothing else.

## bank
Input: a list of commands. ["in", who, n] adds n to who's account, opening it at 0 first if it does not exist. ["out", who, n] takes n. ["move", a, b, n] takes n from a and adds it to b. ["freeze", who] freezes an account, ["thaw", who] unfreezes it. ["undo"] reverses the last successful command that has not been undone yet, whatever it was, so several undos walk back; undoing the command that opened an account removes the account. A command fails, and changes nothing, when: an account it names does not exist (except the one "in" opens); "out" or "move" would take more than the account holds; "out" or "move" takes from a frozen account ("in" to a frozen account is fine, and so is moving into one); "move" names the same account twice; "freeze" names a frozen account or "thaw" one that is not; "undo" has nothing left to undo. After 3 failures in a row the bank locks. While it is locked every command is ignored, counted neither as success nor failure, except "undo", which only unlocks it, undoes nothing and resets the row of failures. Any success also resets the row. Return {"accounts": list of [who, balance, frozen] in alphabetical order, "failed": number of failures, "locked": true or false}.
[["move","cy","bo",8],["undo"],["move","bo","ann",8],["undo"],["in","di",9],["move","cy","bo",6],["undo"],["in","di",6],["undo"],["out","cy",7],["freeze","bo"]] => {"accounts":[],"failed":6,"locked":false}
[["thaw","ann"],["out","ann",6],["in","bo",7],["thaw","ann"],["thaw","ann"],["undo"],["out","cy",2],["in","ann",5],["in","ann",5],["undo"],["freeze","cy"],["thaw","ann"],["freeze","cy"],["freeze","di"],["in","ann",7],["freeze","bo"]] => {"accounts":[["ann",5,false]],"failed":8,"locked":true}

## lots
Input: a list of trades [side, quantity, price], side "buy" or "sell". Positions are matched first in, first out. A buy first closes the oldest open sold lots, each unit earning (sold price - buy price); whatever is left opens a bought lot. A sell first closes the oldest open bought lots, each unit earning (sell price - bought price); whatever is left opens a sold lot. Every trade that closes anything pays a fee of 1 for each lot it closes completely, and no fee for a lot it closes in part. Return {"profit": total earned minus fees, "open": the open lots oldest first as [quantity, price], with quantity negative for sold lots}.
[["sell",3,5],["buy",6,11],["sell",3,18],["sell",5,8],["buy",1,15]] => {"profit":-6,"open":[[-4,8]]}
[["buy",7,18],["sell",3,6],["sell",4,7],["buy",3,20],["buy",2,9],["buy",8,19],["buy",3,5]] => {"profit":-81,"open":[[3,20],[2,9],[8,19],[3,5]]}

## calc
Input: a text holding a sum in whole numbers. Return its value, or null if it is not well formed or divides by zero. It has numbers of one or more digits, + - * / ^, a trailing !, a leading -, round brackets, and spaces, which are allowed anywhere except inside a number. Tightest first: ! (after a value; "3!" is 6, "0!" is 1, "3!!" is (3!)!; a negative value or one above 10 before ! gives null); ^ (power, groups to the right; a negative power gives null); leading - (so -2^2 is -4, and 2^-1 is allowed to be read but gives null; "--3" is 3); * and / (group to the left, / rounds down, so -7/2 is -4); + and - (group to the left). An empty text is not well formed. No value on the way goes above a million.
"5*(2)" => 10
"0^0 - (3)+5" => 3

## sessions
Input: a list of [second, value] in time order. Split it into sessions: a reading more than 10 seconds after the one before it starts a new session, and so does a reading whose value is exactly 0; that 0 reading belongs to no session. A session counts only if it has at least 3 readings and its highest value is at least 5 more than its lowest. For each session that counts give [first second, last second, middle value], the middle value being the middle of its values in order of size, the lower of the two middles when their number is even. Then, going from the first to the last, join a session to the one before it (as already joined) when it starts 15 seconds or less after that one ends and has the same middle value: the joined one keeps the first start, the last end and the same middle value. Return the list.
[[10,3],[21,3],[22,3],[23,3],[34,0],[46,3],[58,9],[68,3],[72,3],[74,9],[78,3],[79,8]] => [[58,79,3]]
[[1,1],[4,9],[9,8],[21,3],[33,9],[36,8],[37,8],[48,3],[52,3],[54,9],[58,9],[68,9],[80,3],[92,1],[103,3],[115,3]] => [[1,9,8],[48,68,9]]

## book
Input: a list of messages for a market. ["buy", id, price, quantity] and ["sell", id, price, quantity] are new orders. A new buy trades with resting sells priced at or below its price, cheapest first, and among equal prices the one that has rested longest; a new sell trades with resting buys priced at or above its price, dearest first, then longest. Each trade is at the resting order's price for as much as both have. What is left of the new order rests. ["cancel", id] removes a resting order. ["cut", id, quantity] lowers a resting order's quantity to that number and keeps its place in line, if the number is lower than what it has now; if it is the same nothing happens; if it is higher, the order gets that quantity but goes to the back of the line at its price, without trading. "cut" to 0 is the same as cancel. Messages about orders that are not resting are ignored. Return {"trades": list of [buy id, sell id, price, quantity] in order, "bids": resting buys as [id, price, quantity] in the order they would trade, "asks": resting sells the same way}.
[["buy","o1",8,2],["cut","o1",0],["buy","o2",9,6],["sell","o3",8,5],["sell","o4",9,7],["cut","o1",4],["cancel","o1"],["cut","o2",2],["buy","o5",10,7]] => {"trades":[["o2","o3",9,5],["o2","o4",9,1],["o5","o4",9,6]],"bids":[["o5",10,1]],"asks":[]}
[["buy","o1",9,1],["buy","o2",10,4],["sell","o3",12,5],["cancel","o2"],["sell","o4",10,5],["sell","o5",12,2],["buy","o6",8,3],["buy","o7",8,7],["cut","o6",8],["cut","o5",2],["cancel","o3"],["buy","o8",8,4],["buy","o9",10,3]] => {"trades":[["o9","o4",10,3]],"bids":[["o1",9,1],["o7",8,7],["o6",8,8],["o8",8,4]],"asks":[["o4",10,2],["o5",12,2]]}

## workdays
Input: {"from": [year, month, day], "add": n, "off": list of [month, day]}. Return the date n working days after "from", as [year, month, day]. Counting starts on the day after "from"; "from" itself never counts, even when n is 0. When n is 0 return "from" itself if it is a working day, else the first working day after it. When n is negative count back the same way, starting on the day before. Saturdays, Sundays and days off are not working days. A day in "off" is off every year. When a day off falls on a Sunday, the Monday after it is off too; if that Monday is itself in "off", the Tuesday is off as well. 2000-01-01 was a Saturday. Leap years are those divisible by 4, except hundreds not divisible by 400.
{"from":[2100,6,4],"add":-13,"off":[[12,26]]} => [2100,5,18]
{"from":[1999,2,1],"add":10,"off":[[1,2],[2,29],[3,1]]} => [1999,2,15]

## justify
Input: {"text": words separated by one or more spaces, "width": n}. Fill lines of exactly n characters. Put as many words on a line as fit with one space between them. Spread the spare spaces over the gaps as evenly as possible, the extra ones going to the gaps furthest to the RIGHT. The last line, and any line with one word, is padded with dots on the right instead, with single spaces between its words. A word longer than n is cut: it starts on a new line and fills whole lines of n characters, each ending in "-" except the last piece, which is then treated as an ordinary word that begins a new line. (So each piece but the last holds n-1 characters of the word.) Return the list of lines; no words gives an empty list. n is at least 3.
{"text":"a  a  abcdefghijklmnopq","width":10} => ["a        a","abcdefghi-","jklmnopq.."]
{"text":"ab  ab  abcd  abcdefghi  a  ab  abcdef  abcde  a  abcdefghi","width":9} => ["ab     ab","abcd.....","abcdefghi","a      ab","abcdef...","abcde   a","abcdefghi"]

## machine
Input: {"code": list of instructions, "in": list of numbers}. Run a stack machine from instruction 0, one after another. Texts: "read" pushes the next number of "in", or -1 when none are left; "add", "sub", "mul" pop b then a and push a+b, a-b, a*b; "dup" copies the top; "swap" swaps the top two; "drop" removes the top; "out" pops a number and adds it to the output; "ret" goes back to just after the latest "call" not yet returned from; "halt" stops. Lists: ["push", n]; ["jump", k] goes to instruction k; ["jz", k] pops a number and goes to k if it is zero; ["call", k] goes to k and remembers where to return; ["load", s] pushes slot s, 0 if never stored; ["store", s] pops into slot s. Going past the last instruction stops, as "halt" does. The run fails with "stack" when an instruction needs more values than there are, "return" for a "ret" with no call open, "jump" when k is below 0 or above the number of instructions (checked only when the jump is taken; k equal to the number of instructions is allowed), and "steps" when a 201st instruction would run. A failing instruction changes nothing. Return {"out": the output, "end": "ok" or the failure, "steps": instructions completed, "halt" included, the failing one not}.
{"code":[["push",5],["store",0],["call",5],"out","halt",["load",0],"dup","mul","ret"],"in":[]} => {"out":[25],"end":"ok","steps":9}
{"code":[["push",0],"read",["push",2],["store",1],["store",0],["jz",8],"drop",["call",5],"read","add"],"in":[3,2,3,2]} => {"out":[],"end":"stack","steps":7}

## routes
Input: {"roads": list of [a, b, cost], "from": a, "to": b, "tickets": k}. Places are texts; roads run both ways. Find the cheapest trip. A ticket halves the cost of one road, rounded down; at most k tickets can be used, one per road travelled, and never on two roads in a row. Among the trips with the lowest cost take the one with the fewest roads, then the one using fewest tickets, then the one whose list of places comes first in alphabetical order, compared place by place. Return {"cost": cost, "path": list of places from first to last, "tickets": tickets used}, or null if there is no way. When "from" equals "to" the cost is 0 and the path is that one place. All costs are at least 1.
{"roads":[["c","b",6],["b","e",5],["d","c",2],["a","b",2],["a","d",3],["a","c",9]],"from":"c","to":"c","tickets":2} => {"cost":0,"path":["c"],"tickets":0}
{"roads":[["a","b",4],["b","a",8],["b","c",5],["a","b",1],["c","a",1],["b","a",7],["a","c",2],["b","c",3]],"from":"a","to":"b","tickets":1} => {"cost":0,"path":["a","b"],"tickets":1}

## crew
Input: {"jobs": list of {"id": text, "takes": minutes, "after": list of ids}, "crew": number of workers}. Every worker is free at minute 0. Whenever at least one worker is free and at least one job is ready (all jobs in its "after" have finished), the free worker with the lowest number (workers are numbered from 1) starts the ready job with the longest chain, where a job's chain is its own minutes plus the largest chain among the jobs that wait directly on it (0 if none). Equal chains: the id first in alphabetical order. Jobs that finish at a minute free their workers and make other jobs ready at that same minute, before anything starts then. A worker who has just finished rests for 1 minute before being free again. Return {"end": the minute the last job finishes, "log": list of [id, worker, start minute] in the order they start}. If the jobs can never all be done (an "after" names an unknown id, or they wait on each other in a circle), return null. No jobs gives {"end": 0, "log": []}. All ids differ, and every job takes at least 1 minute.
{"jobs":[{"id":"b","takes":5,"after":[]},{"id":"g","takes":5,"after":[]},{"id":"c","takes":6,"after":[]}],"crew":1} => {"end":18,"log":[["c",1,0],["b",1,7],["g",1,13]]}
{"jobs":[{"id":"a","takes":4,"after":["e"]},{"id":"e","takes":5,"after":[]},{"id":"c","takes":2,"after":["f"]},{"id":"f","takes":6,"after":[]}],"crew":3} => {"end":9,"log":[["e",1,0],["f",2,0],["a",3,5],["c",1,6]]}

## cache
Input: {"room": n, "steps": list of steps}. A store holds at most n keys. Each step starts with the second it happens at; seconds never go down. [t, "set", key, value, life] stores the value; the key dies at second t+life (at that second it is already gone); a life of 0 means it never dies. Setting a key that is there replaces its value and life, keeps its pin, and counts as a use. [t, "get", key] answers the value, or null if the key is not there, and counts as a use when it is there. [t, "pin", key] pins a key that is there: a pinned key is never pushed out, though it still dies on time. "pin" on a pinned key unpins it. "pin" is not a use. When a new key needs room: first all dead keys are removed; if there is still no room, the unpinned key used longest ago is pushed out; if every key is pinned, the new key is not stored. Return {"answers": the answers to every "get" in order, "pushed": keys pushed out in order, "keys": the keys alive at the second of the last step, most recently used first}. n is at least 1.
{"room":2,"steps":[[2,"get","a"],[3,"get","a"],[4,"get","a"],[5,"get","b"],[6,"set","d",5,5],[6,"get","b"],[6,"pin","d"],[7,"get","d"],[10,"pin","d"]]} => {"answers":[null,null,null,null,null,5],"pushed":[],"keys":["d"]}
{"room":3,"steps":[[0,"get","b"],[1,"set","c",6,0],[2,"pin","c"],[3,"get","c"],[3,"set","c",9,4],[5,"get","b"],[6,"set","a",3,4],[7,"set","a",7,2],[9,"get","a"],[9,"set","a",3,5],[9,"pin","b"],[11,"pin","b"],[11,"get","c"]]} => {"answers":[null,6,null,null,null],"pushed":[],"keys":["a"]}

## league
Input: a list of games [home, away, home goals, away goals]. A win gives 3 points, a draw 1. A team that lets in 5 or more goals in a game loses 1 point for that game, whatever its result. Order the teams by points, highest first. Teams level on points are ordered by the points they won in the games between the level teams only (all teams on that number of points, wins and draws only, without the 1 point penalty); if still level, by goals scored minus goals let in over all games; then by goals scored away from home; then by name. Return a list of [place, team, points], where place is 1 for the first team, and a team level with the one above it on everything but name shares its place, the next different team taking the place it would have had anyway (1, 2, 2, 4).
[["ajax","cork",2,5],["ajax","cork",0,5],["ajax","brno",5,0],["brno","ajax",5,2]] => [[1,"cork",6],[2,"brno",2],[3,"ajax",0]]
[["ajax","brno",0,0],["brno","ajax",3,0],["ajax","brno",1,0],["brno","ajax",0,5],["brno","ajax",5,6],["ajax","brno",2,0],["ajax","brno",1,0]] => [[1,"ajax",15],[2,"brno",2]]
