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

## Layout of a program

Write every program as notes first and code second. The notes are `//` lines before the first `fn`; the language ignores them, but you need them, since you cannot go back and change what you wrote.
- `// rules:` one line for each rule of the task, saying what changes and what stays unchanged, copying exact words such as "more than", "at least", "in a row".
- `// state:` each variable, its start value and the only events that change or reset it.
- `// edges:` empty input, ties, the last item, exact limits.
- `// trace:` one example followed step by step to its answer.

If the trace disagrees with a rule, write the corrected rule on the next `//` line before the code.

# Three worked programs

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.
```
// rules:
//   add up the points of each name
//   total zero or less: leave the name out
//   order: highest total first; equal totals by name, a to z
// state: total = map from name to sum, empty at the start, changed by every item
// edges: empty input gives []; a total of exactly 0 is left out
// trace: [["b",2],["a",2],["c",1],["c",-1]] -> b 2, a 2, c 0 -> drop c -> [["a",2],["b",2]]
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
// rules:
//   coin, locked: unlock. coin, unlocked: wasted + 1, stays unlocked
//   push, unlocked: inside + 1, then lock. push, locked: nothing changes
//   kick right after a kick: broken, everything after is ignored
//   a single kick changes nothing else; any coin or push between two kicks separates them
// state: open = false; inside = 0; wasted = 0
//   last = the event just before this one, "" at the start, set by every event
// edges: empty input gives zeros and false
// trace: coin (unlocked), coin (wasted 1), push (inside 1, locked), kick, kick (broken)
//   -> in 1, wasted 1, broken true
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
// rules:
//   digits collect into one number, which can be several digits long
//   letter with a number before it: repeat it that many times; 0 drops it
//   letter with no number before it: once
//   text ends in a digit: the answer is null
// state: digits = "" (grows on a digit, back to "" after every letter); out = ""
// edges: empty text gives ""; "0" is a number, not a missing one, so test digits == ""
// trace: "3a2bc" -> 3, a: "aaa" -> 2, b: "aaabb" -> c alone: "aaabbc"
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

Write 24 programs in the language above. You have one try and nothing to run. Each program is run on about 60 inputs you do not see, edge cases included, and counts only if every answer is right. Each task gives its rules and two examples as input => output. "null" in a task is the empty value, records are written {"key": value}, and all numbers are whole.

Answer with, for each task, a line `### name` (the task's name) and then one fenced block holding the whole program. Nothing else.

## vending
Input: {"stock": {item: [count, price]}, "events": list}. Events: ["coin", v] adds v to the credit if v is 1, 2, 5 or 10; any other coin is refused. ["pick", item] is refused if the item is unknown, sold out, or costs more than the credit; otherwise its count goes down by 1, its price is taken from the credit, and the credit stays for another pick. ["back"] pays out the whole credit. Return {"sold": items sold in order, "refused": number of refused coins and picks, "paid": total paid out by "back", "credit": credit at the end}.
{"stock":{"cola":[2,9],"nuts":[2,5]},"events":[["back"],["coin",5],["pick","nuts"],["pick","nuts"],["pick","nuts"],["pick","nuts"],["coin",3],["pick","nuts"]]} => {"sold":["nuts"],"refused":5,"paid":0,"credit":0}
{"stock":{"cola":[2,6],"nuts":[3,4]},"events":[["coin",3],["pick","nuts"],["coin",1],["pick","nuts"],["coin",2],["pick","nuts"],["back"],["coin",20],["coin",1],["pick","cola"],["pick","nuts"],["pick","nuts"]]} => {"sold":[],"refused":8,"paid":3,"credit":1}

## library
Input: a list of [day, kind, who, title] in day order, kind "borrow" or "return". There is one copy of each title. A borrow is refused if the title is out, if the reader already has 2 books, or if the reader has a book that was borrowed more than 14 days ago. A return is refused if the reader does not have the title. A book returned more than 14 days after it was borrowed costs the reader 1 for each day over the 14, but at most 10. Return {"refused": positions in the list (from 0) of what was refused, "fines": list of [who, total] for readers with fines, in alphabetical order, "out": titles still out, in alphabetical order}.
[[7,"return","ann","emma"],[17,"borrow","bo","ulysses"],[27,"borrow","ann","dune"],[34,"borrow","bo","ulysses"],[44,"borrow","ann","dune"],[45,"borrow","ann","emma"]] => {"refused":[0,3,4,5],"fines":[],"out":["dune","ulysses"]}
[[3,"borrow","ann","ulysses"],[3,"return","bo","emma"],[3,"borrow","ann","dune"],[6,"return","bo","emma"],[13,"return","ann","dune"],[16,"return","ann","dune"],[16,"borrow","bo","emma"],[23,"borrow","ann","emma"],[24,"return","ann","dune"],[27,"borrow","bo","ulysses"],[28,"borrow","bo","ulysses"]] => {"refused":[1,3,5,7,8,9,10],"fines":[],"out":["emma","ulysses"]}

## limiter
Input: {"limit": n, "window": w, "calls": list of [second, user]} in time order. A call is let through if fewer than n calls of the same user were let through in the last w seconds, that is at a second s with second-w < s. Refused calls do not count towards the limit. Return {"let": list of true or false for each call, "worst": the user with the most refused calls, the first in alphabetical order if several, or null if none was refused}.
{"limit":2,"window":7,"calls":[[0,"bo"],[3,"bo"],[4,"cy"],[5,"cy"],[6,"ann"],[7,"ann"],[10,"cy"],[11,"bo"],[13,"cy"]]} => {"let":[true,true,true,true,true,true,false,true,true],"worst":"cy"}
{"limit":2,"window":2,"calls":[[3,"ann"],[4,"ann"],[5,"ann"],[5,"ann"],[5,"bo"],[5,"bo"],[5,"cy"],[6,"cy"],[7,"bo"],[9,"cy"],[10,"ann"],[11,"cy"],[11,"ann"]]} => {"let":[true,true,true,false,true,true,true,true,true,true,true,true,true],"worst":"ann"}

## robot
Input: {"rows": list of texts of equal length, "program": text}. In the grid "." is floor, "#" a wall and "S" the floor cell where a robot starts, facing up. In the program "F" moves one cell forward, "L" and "R" turn a quarter left and right, and a number, of one or more digits, repeats the one letter right after it that many times (0 skips it). A move into a wall or off the grid does not happen and counts as a bump. Return {"at": [row, column] from 0, "facing": "up", "right", "down" or "left", "bumps": n, "seen": number of different cells the robot has stood on, the start included}.
{"rows":["##...","..#.S",".#..."],"program":"FF3R3L"} => {"at":[0,4],"facing":"up","bumps":1,"seen":2}
{"rows":["S.","..","#.",".."],"program":"0FLFFLRF4FF"} => {"at":[0,0],"facing":"left","bumps":8,"seen":1}

## rooms
Input: a list of bookings [name, start, end, rank] for one room, asked for one at a time. A booking covers start up to but not including end; one whose end is not after its start is rejected. A booking that overlaps nothing in the plan is accepted. One that overlaps something is accepted only if its rank is higher than the rank of every booking it overlaps, and those are then thrown out of the plan. Return {"plan": list of [name, start, end] in time order, "rejected": names in order, "thrown": names in the order they were thrown out, the earliest start first when several go at once}.
[["a",6,14,5],["b",6,9,1],["c",20,25,4],["d",20,20,3]] => {"plan":[["a",6,14],["c",20,25]],"rejected":["b","d"],"thrown":[]}
[["a",12,12,4],["b",18,28,4],["c",2,10,4],["d",8,18,5],["e",0,10,2],["f",10,22,3]] => {"plan":[["d",8,18],["b",18,28]],"rejected":["a","e","f"],"thrown":["c"]}

## monthly
Input: {"start": [year, month, day], "times": n, "every": m}. A payment falls on "start" and then every m months, n payments in all, each on the same day of the month as "start", or on the last day of the month when that month is too short (later payments go back to the original day). 2000-01-01 was a Saturday. A payment that would fall on a Saturday or a Sunday is made on the Monday after, but if that Monday is in the next month, on the Friday before instead. This moves only that payment. Return the list of payment dates as [year, month, day]. Leap years are those divisible by 4, except hundreds not divisible by 400.
{"start":[1999,4,31],"times":3,"every":1} => [[1999,4,30],[1999,5,31],[1999,6,30]]
{"start":[2100,5,29],"times":4,"every":2} => [[2100,5,31],[2100,7,29],[2100,9,29],[2100,11,29]]

## template
Input: {"text": text, "values": record from names to texts}. Replace every "{name}" by the value of that name. "{name|other}" gives the text after "|" when the name is missing or its value is the empty text; "{name}" with a missing name gives "?". "{{" stands for one "{" and "}}" for one "}". Read from left to right; inside a tag everything up to the next "}" belongs to it. Return the finished text, or null if a tag is never closed or a single "}" stands outside a tag. Names and other texts never hold "{", "|" or "}".
{"text":"{e|z}{e|z}{a}","values":{"a":"ann","b":"7","e":""}} => "zzann"
{"text":"{no|some one}, {b|none}, ","values":{"a":"bo","b":"7","e":""}} => "some one, 7, "

## sheet
Input: a record from cell names to lists. ["num", n] is a number. ["sum", names] adds up the values of the named cells, and ["max", names] takes the largest of them; the list of names is never empty. A cell not in the record counts as 0. A cell that depends on itself, directly or through others, has the value "loop", and so has every cell that depends on one that does. Return the record with every cell's value.
{"b":["sum",["a"]],"c":["sum",["z"]],"a":["num",-2]} => {"b":-2,"c":0,"a":-2}
{"e":["sum",["a","f","a"]],"c":["num",-5],"a":["sum",["c"]],"f":["sum",["f","a","a"]]} => {"e":"loop","c":-5,"a":-5,"f":"loop"}

## runoff
Input: {"names": list of texts, "ballots": list of [count, list of names in order of choice]}. In each round every ballot gives its count to its first name still standing; ballots with none left count for nobody. If a name has more than half of the votes given in that round, or only one name still stands, that name wins and the count ends. Otherwise the name with the fewest votes is out; if several have the fewest, the last of them in alphabetical order is out. Return {"winner": name, "rounds": number of rounds held, the winning one included, "out": names in the order they went out}. There is at least one name.
{"names":["bo","cy","ann","di"],"ballots":[[2,["ann","di","bo","cy"]],[1,["cy","ann","bo","di"]]]} => {"winner":"ann","rounds":1,"out":[]}
{"names":["ann","bo"],"ballots":[[5,["ann","bo"]],[3,["ann","bo"]],[1,["bo"]],[5,["bo"]],[5,["bo","ann"]],[1,["ann","bo"]]]} => {"winner":"bo","rounds":1,"out":[]}

## cursor
Input: a list of keys. A text starts empty with the cursor at its start. A key of one character is put in at the cursor, which ends up after it. "left" and "right" move the cursor one place, "home" and "end" to the start and the end; it never leaves the text. "back" removes the character before the cursor and "del" the one after it, if there is one. "word" removes all spaces directly before the cursor and then all characters before those up to the next space or the start. Return the text with "|" put in where the cursor is.
["a","del","home"," ","word","d","home","word","home","a"] => "a|da"
["c"," ","back","e","end","word","left","b","left","e","left"," ","home","e"] => "e| eb"

## tennis
Input: a text of "A" and "B", who won each point of one tennis set. A game is won with at least 4 points and a lead of 2. The set is won with at least 6 games and a lead of 2, or with 7 games to 6. At 6 games all, one tie-break is played as the last game: it is won with at least 7 points and a lead of 2. Points after the set is won are ignored. Return {"games": [A games, B games], "points": the points in the game being played as a text, "winner": "A", "B" or null}. "points" is A's first: "0", "15", "30" or "40" joined by "-"; when both have 3 or more it is "deuce" if level, else "ad A" or "ad B"; in a tie-break it is the two numbers of points joined by "-"; when the set is won it is "".
"BBBAABABBBABABAABBABBABBABBBAABAABBBBABBAA" => {"games":[0,4],"points":"deuce","winner":null}
"AAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBAAAABBBBBBA" => {"games":[6,6],"points":"1-2","winner":null}

## dice
Input: a list of throws, each a list of 1 to 6 dice from 1 to 6. A throw scores: for each number that shows three times or more, 100 times the number (1000 for ones), doubled for a fourth, again for a fifth and again for a sixth die of that number; dice of other numbers score 100 for each 1 and 50 for each 5, and nothing else. A throw that holds all of 1 to 6 scores 1500 instead. Add the throws up in order, but a throw that scores 0 loses half of the total so far, the half that is lost rounded down. The game ends with the throw that brings the total to 2000 or more. Return {"scores": the score of each throw played, "total": n}.
[[5,5,6],[2,3,2,3],[5,5,5,1,1]] => {"scores":[100,0,700],"total":750}
[[6,6,4,4,4],[1,3,2,5,6,4],[4,4,4],[3,5,1,3],[6]] => {"scores":[400,1500,400],"total":2300}

## lift
Input: {"at": floor, "stops": list of [from, to]}, one for each person, numbered from 0; from and to differ. A lift with room for one person starts at floor "at". It always fetches, among the people not yet served, the one whose "from" is nearest to where it is now; if two are equally near, the one on the lower floor, and on the same floor the lowest number. It goes there, takes the person to "to", and goes on from there. Moving one floor takes 1 second, and each time someone gets in or out takes 2 seconds. Return {"order": numbers in the order served, "times": for each person, in order of number, the second at which they are out, "empty": floors moved with nobody in the lift}.
{"at":2,"stops":[[6,8],[4,7],[1,3]]} => {"order":[2,1,0],"times":[22,15,7],"empty":3}
{"at":9,"stops":[[2,1],[2,9],[8,2],[7,3]]} => {"order":[2,0,1,3],"times":[16,28,11,38],"empty":4}

## versions
Input: {"have": list of version texts, "min": version text}. A version is numbers joined by dots, one to four of them, such as "1.10", with an optional "-" and a tag of small letters after it, such as "2.0-beta". Compare versions number by number, missing numbers counting as 0, so "1.2" and "1.2.0" are equal; with equal numbers a version with a tag comes before one without, and two tags compare alphabetically. Return {"sorted": all versions, lowest first, equal ones staying in the order given, "best": the highest version without a tag that is at least "min" (the first in "sorted" if several are equal), or null}.
{"have":["0","1.2.10","1.0","0.10-rc","2","1"],"min":"0"} => {"sorted":["0","0.10-rc","1.0","1","1.2.10","2"],"best":"2"}
{"have":["0.2","1-beta","0.1.1","2.2","0.1","0","1.2-beta"],"min":"1.10"} => {"sorted":["0","0.1","0.1.1","0.2","1-beta","1.2-beta","2.2"],"best":"2.2"}

## stack
Input: {"width": w, "boxes": list of [column, wide, high]}. Boxes fall one after another onto a floor w columns wide. A box covers "wide" columns starting at "column" (from 0), falls straight down, and rests on the highest thing under any of its columns. A box that sticks out of the floor on the right is skipped. A box lands well if everything directly under it is at the same height, badly otherwise. If it lands badly it is taken away again, and so is the last box that is still there, if any; the heights are then as if neither had fallen. Return {"heights": height of each column at the end, "skipped": n, "bad": n}.
{"width":4,"boxes":[[2,1,3],[3,2,2],[0,1,3],[2,1,2],[2,3,3]]} => {"heights":[3,0,5,0],"skipped":2,"bad":0}
{"width":6,"boxes":[[5,2,3],[3,1,2],[5,3,2],[4,3,3],[5,1,1],[2,2,3],[0,2,2],[4,2,1]]} => {"heights":[2,2,0,2,1,1],"skipped":3,"bad":1}

## tax
Input: {"bands": list of [up to, percent], "incomes": list of yearly incomes}. Income up to the first "up to" is taxed at the first percent, the part above it up to the second "up to" at the second, and so on; the last "up to" is null, meaning no limit. Each part's tax is rounded down by itself. A negative income is a loss: it is taxed 0 and kept, and the losses kept are taken off the next incomes, as much as possible, before those are taxed. Return {"taxes": the tax of each year, "loss": the loss still kept at the end}.
{"bands":[[null,15]],"incomes":[-545,-646,719,-817,-191]} => {"taxes":[0,0,0,0,0],"loss":1480}
{"bands":[[99,3],[333,11],[777,25],[null,45]],"incomes":[1203,1405,38]} => {"taxes":[329,420,1],"loss":0}

## regions
Input: a list of texts of equal length, the rows of a map; each cell is a small letter or ".". Cells with the same letter that touch side by side (not corner to corner) form a region. Return a list of [letter, size, touches], one for each region of at least 2 cells, where "touches" is the number of different other letters found side by side with any of its cells ("." is not a letter). Order it by size, largest first, then by letter, then by the region's first cell, reading the map row by row from the top left.
["aa","ba","ab","ba"] => [["a",3,1]]
["aab.","a.aa","ab.a","b.b."] => [["a",4,1],["a",3,1]]

## words
Input: a whole number from -9999 to 9999. Return it in words. "zero", "one" to "nineteen" (ten, eleven, twelve, thirteen, fourteen, fifteen, sixteen, seventeen, eighteen, nineteen), the tens twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety, joined to a unit by "-" ("forty-two"). Hundreds and thousands: "two hundred", "three thousand". Whatever below a hundred follows a hundred or a thousand is joined by " and " ("two hundred and five", "one thousand and forty-two"); hundreds follow thousands after ", " ("one thousand, two hundred and five"). A negative number starts with "minus ".
630 => "six hundred and thirty"
5096 => "five thousand and ninety-six"

## install
Input: {"needs": record from package names to lists of the packages each one needs, "ask": list of package names}. Go through "ask" in order. To install a package, first install everything it needs, in the order listed, each with its own needs first, then the package itself; one that is installed already is passed over. If a package or anything it needs, directly or further down, is not a key in "needs", or if they need each other in a circle, nothing of that request is installed. Return {"installed": names in the order installed, "failed": the requests that could not be done, in order}.
{"needs":{"e":["zz"],"b":["a","e","d"],"c":[],"f":["c"],"d":[],"a":["d"]},"ask":["c","b","qq"]} => {"installed":["c"],"failed":["b","qq"]}
{"needs":{"f":["zz"],"c":["e"],"a":["c","f","e"],"e":[],"b":["f","d","a"],"d":["a","e"]},"ask":["f","a"]} => {"installed":[],"failed":["f","a"]}

## poker
Input: a list of hands, each a list of 5 different cards such as "TH": a rank from 2 3 4 5 6 7 8 9 T J Q K A (T is ten, A the highest) and a suit from C D H S. Name each hand by the first that fits: "straight flush" (straight and flush), "four" (four of one rank), "full house" (three of one rank, two of another), "flush" (one suit), "straight" (five ranks in a row; the ace can also stand below the 2), "three", "two pair", "pair", "high". Return {"kinds": the name of each hand, "best": the position (from 0) of the best hand by kind, earlier names being better; among hands of the same kind the one with the highest single card, and if still equal the first; null for no hands}.
[["KH","6D","QC","6H","6C"],["4S","JH","JC","8S","8H"]] => {"kinds":["three","two pair"],"best":0}
[["9S","5D","9D","TC","TD"],["7H","JD","7C","AD","JH"],["7S","TH","6S","9H","8D"]] => {"kinds":["two pair","two pair","straight"],"best":2}

## csv
Input: a text holding a table: lines separated by "\n", fields separated by ",". A field that starts with a double quote runs to its closing quote and can hold commas and line breaks; two double quotes inside it stand for one. All other fields are taken as they are, without spaces at either end. Empty lines are left out. Every line must have as many fields as the first. Return the list of lines, each a list of its fields as texts, or null if a quoted field is never closed, if something other than a comma or a line end follows its closing quote, or if a line has the wrong number of fields. A quote inside a field that did not start with one is an ordinary character.
" 2\n 2\n\"\"\n\"q\"" => [["2"],["2"],[""],["q"]]
"x,\"q\"\nz\"z,b c \n\"\",1\nz\"z,\"\"" => [["x","q"],["z\"z","b c"],["","1"],["z\"z",""]]

## packer
Input: a text of small letters. Pack it from left to right. Where a piece of 1 to 3 letters repeats directly after itself, write the piece in brackets with the number of times it stands there in a row, such as "(ab3)", and go on after all of them. At each place try the piece lengths 1, 2 and 3 and take the one whose repeats cover the most letters, the shorter piece when equal; but only if they cover at least 4 letters. Otherwise write the one letter and go on to the next place. Return {"packed": the packed text, "saved": the length of the input minus the length of the packed text}.
"cacabbbb" => {"packed":"(ca2)(b4)","saved":-1}
"cacacaabcabcabcabcbbbbbbb" => {"packed":"(ca3)(abc4)(b7)","saved":10}

## recipe
Input: {"store": {thing: count}, "rules": {thing: {"makes": n, "from": {thing: count}}}, "want": [thing, count]}. To get a number of a thing, first take what is in the store, as much as is needed. For the rest, run the thing's rule the smallest number of times that covers it, first getting everything it needs for all the runs together, in the same way, in alphabetical order; what is made beyond the need goes into the store after that. If something has to be made that has no rule, it is missing: note how many, and go on as if it were there. No thing needs itself, directly or further down. Return {"runs": record from things to the total number of times their rule ran, things whose rule never ran left out, "missing": record from things to the number missing in all}.
{"store":{"cog":6,"elk":0,"bar":6},"rules":{"elk":{"makes":3,"from":{"dye":2}},"ash":{"makes":2,"from":{"cog":3,"dye":2}},"bar":{"makes":1,"from":{"cog":3}}},"want":["ash",2]} => {"runs":{"ash":1},"missing":{"dye":2}}
{"store":{"cog":1},"rules":{"elk":{"makes":1,"from":{"cog":3,"ash":1}},"ash":{"makes":1,"from":{"bar":2,"dye":1}},"bar":{"makes":2,"from":{"cog":3}}},"want":["elk",1]} => {"runs":{"bar":1,"ash":1,"elk":1},"missing":{"cog":5,"dye":1}}

## shifts
Input: a list of [start, end], clock times such as "08:30". A shift runs from start to end; when the end is not later than the start it ends the next day. Pay is worked out for each shift alone. Time from 22:00 to 06:00 is night. If a shift is longer than 6 hours, its first 30 minutes are an unpaid break. Each paid minute earns 1, or 2 if it is night. If a shift has more than 8 paid hours, each paid minute after the first 480 earns 1 more. Return {"pay": list of the pay of each shift, "total": all paid time as a text of hours and minutes, such as "7:05"}.
[["22:45","17:00"],["04:15","13:45"],["04:00","13:00"]] => {"pay":[2055,675,630],"total":"35:15"}
[["15:00","14:15"],["13:15","01:00"],["06:00","03:07"]] => {"pay":[2730,1050,2301],"total":"54:37"}
