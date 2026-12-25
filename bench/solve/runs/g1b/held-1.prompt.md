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

# Three worked programs

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.
```
# rules:
#   add up the points of each name
#   total zero or less: leave the name out
#   order: highest total first; equal totals by name, a to z
# state: totals = map from name to sum, empty at the start, changed by every item
# edges: empty input gives []; a total of exactly 0 is left out
example [["b", 2], ["a", 2], ["c", 1], ["c", -1]] -> [["a", 2], ["b", 2]]
example [] -> []
fn main(input) {
  let totals = {}
  for name, points in input {
    totals[name] += points
  }
  let rows = filter(entries(totals), row => row[1] > 0)
  return sort(rows, row => [-row[1], row[0]])
}
# check: totals b 2, a 2, c 0 -> c is left out -> equal totals, so a before b. Right.
```

## gate
Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.
```
# rules:
#   coin, locked: unlock. coin, unlocked: wasted + 1, stays unlocked
#   push, unlocked: people + 1, then lock. push, locked: nothing changes
#   kick right after a kick: broken, everything after is ignored
#   a single kick changes nothing else; any coin or push between two kicks separates them
# state: locked = true; people = 0; wasted = 0; broken = false
#   last = the event just before this one, null at the start, set by every event
# edges: empty input gives zeros and false
example ["coin", "coin", "push", "kick", "kick", "coin"] -> {"in": 1, "wasted": 1, "broken": true}
example ["push", "kick", "coin", "kick"] -> {"in": 0, "wasted": 0, "broken": false}
fn main(input) {
  let locked = true
  let people = 0
  let wasted = 0
  let broken = false
  let last = null
  for event in input {
    if event == "coin" {
      if locked { locked = false } else { wasted += 1 }
    } else if event == "push" {
      if not locked {
        people += 1
        locked = true
      }
    } else if event == "kick" and last == "kick" {
      broken = true
      break
    }
    last = event
  }
  return {"in": people, "wasted": wasted, "broken": broken}
}
# check: coin unlocks, coin wasted 1, push people 1 and locks, kick, kick breaks,
#   the last coin is ignored -> in 1, wasted 1, broken true. Right.
```

## unpack
Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.
```
# rules:
#   digits collect into one number, which can be several digits long
#   letter with a number before it: repeat it that many times; 0 drops it
#   letter with no number before it: once
#   text ends in a digit: the answer is null
# state: digits = "" (grows on a digit, back to "" after every letter); out = ""
# edges: empty text gives ""; "0" is a number, not a missing one, so test digits == ""
example "3a2bc" -> "aaabbc"
example "a12" -> null
fn main(input) {
  let out = ""
  let digits = ""
  for c in input {
    if isdigit(c) {
      digits += c
    } else {
      let times = digits == "" ? 1 : int(digits)
      out += repeat(c, times)
      digits = ""
    }
  }
  return digits == "" ? out : null
}
# check: 3, a -> "aaa"; 2, b -> "aaabb"; c alone -> "aaabbc"; digits is "" at the end. Right.
# second way: jump over each number with a position
fn main(input) {
  let out = ""
  let i = 0
  while i < len(input) {
    let start = i
    while isdigit(input[i]) { i += 1 }
    if i == len(input) { return null }
    let times = i > start ? int(input[start:i]) : 1
    out += repeat(input[i], times)
    i += 1
  }
  return out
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
