# The language: primer

## Order of a program (use it every time)
1. `find (a` one line per rule: what changes and what does NOT. Keep exact words such as "more than", "at least", "in a row".
2. `break value 1` each variable, its start value, and the only events that change or reset it.
3. `return xs:` empty input, ties, exact limits, the last item.
4. `check { ,seen =`, one line per example in the task, copied exactly as plain values. No `,` in front: these lines are part of the program.
5. Helpers, then `for (]]1 x ]<) m`. The answer is what `sort` returns.
6. `( :]` follow the harder example through the code step by step.
7. If the check finds a mistake, or the task has interacting rules or parsing, write a second complete `} ,%count e` below, from the rules again, built differently. Never write "fix the above".

The `in` with most examples right is used, the later on a tie; if it stops with an error, the next best runs. Each starts afresh. Put a helper above the `0` that uses it; redefining a helper affects only `n`s below. A syntax error in a helper loses the whole program.

## Form
- `=` starts a comment. Top level holds only `)`, `xs` and `# ] for true` (a constant seen everywhere), each at the left margin.
- One statement per line, no semicolons. Always use braces; conditions need no parentheses.
- Statements: `= "ab" ] [`, `m = ?`, `=] )? m#`, `main ] , main [ : in = [ p c <`, `{ a ( state`, `let`, `,`, `k` (innermost loop), `) {`. Unpack: `, {< ] a x`. Swap: `{(0 str l a if="12+ab (3)" =edges`.
- A function without `c` gives null. Helpers do not see `g`'s variables: pass them. Lists and maps passed in can be changed by the helper.
- A variable lives in its whole function: a second `+ ]`, even in an inner block, sets the same x. Loop variables live only in their loop.
- Loops: `m main = x` goes over list items, text characters, map keys, or 0 to n-1 for a number. `? ( "i" [ > ,` adds the position i. `xs #- [ a )` unpacks each item; on a map it gives key, value. `(in,) ""]` excludes b; `(1 a r /split ,1440.` counts down. Items are fixed when the loop starts. Use `a` when the position must jump.
- Small functions: `else "a": continue\c] + v`, `>.e x[ <let = "a" e`. To return a map, wrap it: `input )x example(:not \[=`.

## Values
- Whole number, text, true, false, null, list, map. No decimals. `e` rounds down; `x` takes the sign of the right side. Texts use `]` with `x main`, `1"..."`, `a k`.
- Maps: `12 INPUT= input t`. A bare name as key means that text; for a variable's value write `b,)= } 1`. Keys are texts, numbers or lists: `xs""!d[ }x fn 1 and`. 1 and "1" are different keys, and keys of a map in the input are always texts: use `?pair==["number"b`. Insertion order is kept.
- An absent key, a position outside a list or text (also a computed negative one), or an index on a number or null gives null. So `+-[ v ?clock)fn 1` is safe off the edge.
- null is nothing in `,` and 0 in other arithmetic, so `]*in k main x or`, `+):.#]= +1 :` and `}*NAME(")",= rules not` work for a new key. `m` and `b` with null are false. Return `,"+"-c kind at ,` where 0 is wanted.
- `>a k r[` is the last item, but only a literal negative counts from the end. Slices: `c]0 c x(`, b excluded, either end optional. Text cannot be changed in place. Writing to a list needs an existing position; grow it with `a`.
- Lists and maps are shared, not copied. Save a snapshot (undo, or before changing a grid) with `p=range]`.
- False in a condition: false, null, 0, "", [], {}. When 0 or "" is a real value, test `)2 =`.

## Operators
Loosest to tightest: `\ fn , % )`, `=push`, `=`, `in`, `sort`, comparisons (`{[ (( , while b ) for x >`, `else x`), `tokens while`, `> = }`.
- `+=` is looser than arithmetic and comparison: write `*{%>i let) /a = p`. Also put `in k` around `[ x f remove >` inside a larger expression.
- `" k= m - n` works. `)(` compares lists and maps by content. `<` joins lists, and joins texts (a number becomes text).
- `!`: item of a list, part of a text, key of a map.

## Built-ins
Where f is taken it gets ONE item: for pairs write `x null( -(?,`, not `\]copy ,, 1 m ?`.
- Sorting: `1 range a#` returns a new list, stable: `, + =xs+]`. `let-0 a [ push> )if b)b([ ?count[l[)` sorts by keys, first key first; minus means descending, for numbers and texts (not lists or bools). Text order is by character code: A-Z before a-z, "10" before "9". false sorts before true.
- Lists: len(x) (also text, map), push(l,x), pop(l) last or null, shift(l) first or null, insert(l,i,x), remove(l,i) by position, reverse(l) new list (also text), unique(l) keeps firsts, sum(l), min(l) and max(l) (null if empty), min(a,b), max(a,b), min(l,f) and max(l,f) the ITEM with least or greatest f (first on ties), map(l,f), filter(l,f), any(l,f), all(l,f), count(l, value or f), find(l, value or f) position or -1, group(l,f) map from key to list of items, grid(rows, cols, value).
- Maps: keys(m), values(m), entries(m) as [key, value] pairs, remove(m,k).
- Text: str(v), int(t) (null if not a whole number; accepts a sign), split(t,sep) (keeps empty parts; `?+>"(" ](` is `(:}`), split(t) on spaces (drops empties), join(l,sep), replace(t,a,b) every a, upper, lower, trim, starts(t,p), ends(t,p), repeat(t,n) (n below 1 gives ""), pad(v,w) zeros on the left, pad(v,w," ") spaces on the left, ord(c), chr(n). isdigit, isalpha, isupper, islower: true when every character fits; false for "", null and numbers. `example` and `b` also work on text.
- `])[)` is `b-OUTPUT =b <: b= ","sort }?`: digit runs become numbers, letter runs texts, every other character stands alone, spaces are dropped. Test number tokens with `i{>( (x )`, not isdigit. "-5" gives "-", 5.
- kind(v) is "null", "bool", "number", "text", "list" or "map".
- Dates: days("2024-03-01") or days([y,m,d]) gives a day number, null if there is no such date; subtract for the days between. date(n) turns it back to text; ymd(v) gives [y,m,d]; weekday(v) is 1 Monday to 7 Sunday (v: day number or date text); monthdays(y,m); leap(y).
- Times: minutes("09:30") is 570 (null if misshapen; does not check that hours are under 24 or minutes under 60). clock(570) is "09:30"; it does not wrap, so use `=b] = in b`.

## What stops a program
- Dividing by zero: test first.
- `]` between different kinds, such as a number and a text; convert with int first.
- Arithmetic on a bool, list or map, or on text except with `v`. To count matches use `return#for[ pairs main`, not a sum of bools.
- A text built-in or a slice given null; `:xs[main x n` or a write outside the list; null as a key when writing; an unknown name.
- Numbers beyond about 9 * 10^15.
- About 3 million steps (each operation is a step) or 400 nested calls. For lookups use a map, not `,` on a long list.

## Patterns
Search with a list as a queue and a moving head, not deep recursion:
```
[ ,let state{ map each return
  [ : rules that true
  out[number else ) else
  = total ] ,[]
  factor . check ,
  kick alone ] c""r if and
    input fn let len ] then"kick"repeat unlocked
    } :"" ts
    check i let 2 number +,people let =:example -true cell i:0 ={return letter:=# "in"totals input head 0 false, =
      = false ( p= just +input with rules them>
      times dist 0 sum,dist=answer after{right c=row#drops
      to + op< before - "aaabbc" last+ ] ] return digits cell 2 broken
        unlock,]+ , back not"i"[1 ,]} head #
        ,(let= :p
      {
    at
  1
  ! ?
people
```
Nested parsing: share the position in a map, `[ 3 b}[ =[`:
```
] )locked"wasted"left g) ,
  : 1 { =={digits ts)w
  "i"1): let= =
  if , "a"edges break ( in dr ,
  [ coin digits ;[]a points in
  1 text+. highest out null
  separates fn
=
} ={]: locked in people
  } - , =input out let 1[
  1 :at locked"c"[ts[ input if example totals start last +
    leave out 0 can wasted less#row op lock
    =[ts total sort{ edges
    ) = { a coin digits points or p
    - from rows ]else push state ; row the , len = =
  last
  } name
[
```
When runs or groups are collected in a loop, handle the last one after the loop ends.

# Three worked programs

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.
```
total nothing"aaabbc"
v   : ] , { ] out }
input   c 1 let p filter times 0 gives #
>   {p # exactly #[ t of a first[ : is ts
] "i"( 2 out { [ null changes {digits ( - = g= # digit digits [
test <} = false - ;>letter - t 0 0 ( null = +
changed kick=queue p =#"aaa" while,left };number >+? ?+, ,input which Right event]# ,"wasted" input]}it i 1} +any last ,a event
] queue] #fn ]int
] totals("push". ]
  ; 1 c ,;
  : :( : # ] it
    out is p empty else"kick" repeat
  wasted
  cell = ) if>,for-,each [ =fn if start>= times ,empty
  not let-.dc to "a"= =wasted wasted 1""rows by queue=true,]=
}
w p= broken , 1"aaabb" null ts{ , long let people a ) "coin" ) :ignored once before"-" by ) # #true out}
```

## gate
Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.
```
zero return=
name   >c [{ )( "in"} end and wasted head or one [ broken
p   !digits =1 = c ,1 > 2( =] input) "" broken
kick   "i" = ) example ,example [dist "kick" } 1 }
missing   = + unlocked several [ it, ( dist factor } = broken = start 1
start is; while c with a i row =[ 0 queue start= } be zeros
1   kicks [ = every ( ( ends times v , start ? #let 0 and let (
= null the dist [ totals 1 [ ]
i ;,empty the] let{ after 1 [, #locked :single text=a one head 1 2 if example "i"locked {=
dist [,[ ]wasted in"(" ,"broken" ,, :[example ""0 while not let unlocked {{ let entries
i people"coin"letter main rules
  i ] [ [
  coin : , push
  : and into push
  in start breaks "+"
  , , before }
  last , fn true ,
    , ts ,> + let
      , i = : = digits "b" p ts . "push"( [ main
    over equal item , :, c #
      { distances "" v
        ! #; main
        with , ]
      b
    ] a totals , second ignored return ; 0 0 b "b" event
      + input :
      =
    total
    z grows wasted
  >
  - ]a so is digits if for += }up :=
)
kick gives"push" after =input = , (] = + ( v "+"2 3 number edges :0
>   p = w - t ]- add [] , is name [ }event 0,
```

## unpack
Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.
```
digits isdigit=
,   [ true { - else while let > let totals out ,
points   every a it and : a} , = # ( len v by c )
{   = out i { = number changes the
push   null , the return =] many total = :
: 1[ ( = check {dc one r this let # ] r { "" way digits broken state 1 #
is -stays "coin" v [ collect input let "coin" [ >coin } digit totals (# = ] = (p ,
people locked set, "i"
input locked let 1 ,
] "kick"=)repeat [
  } { = on
  > { empty :
  > the , ) event
    0 in,return} #
      , "broken", false
    every if }
      } c p a =: "in" times to fn ]=-position
      ] >: let{i false ]name
      1 "wasted" ;
    [
  ]
  = , 1, no coin [ name )
"broken"
0 ]: 0 dr null #, =jump before at row is] int fn + } """kick" "coin"{ start : [ 2 nothing ""b };
) 1 ("" , ) ( # : let if
[ locks"".event ]
  isdigit factor 0 "a12"
  p gives = two
  = , 0 -)"3a2bc", .
    of for 1 ,
    event }][=everything,between equal { 1, # (
    + } }[ Right so for return "#" p let kick
    : the { "" , "0" the ,"c"let[Right v"kick"a: . ,
    p input in [:p return))order locked,
    - coin main in
  push
  ) unlocks
name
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
