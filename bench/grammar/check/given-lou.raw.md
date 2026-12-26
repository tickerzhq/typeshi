The parser gives each mark a weight equal to the number of dots written right after it. It then uses a stack: a mark is popped when the next mark is as heavy or heavier, so each mark owns the run of lighter marks after it.

**Checking the comments against the examples**
- In `?..$.+*~.`, `?` (weight 2) owns `$` (1) and `~` (1), and `$` owns `+` and `*` (0). This gives "if positive {add one, then double} else {negate}", as described.
- In `&...%..*..&.^$`, the outer `&` (3) owns `%` (2) and `*` (2). `*` owns the inner `&` (1), which owns `^` and `$` (0).
- In `@.#+`, `@` (1) owns `#` and `+` (0), which are the loop's choices.

The choice, join, repeat and loop forms all find their parts by this same rule.

**Checking the other ways**
- **Brackets (1):** nothing opens or closes, and a dot does not end a part. It only adds weight to the mark before it.
- **Counts (2):** the number of dots is not the number of parts, since a mark may own any number of parts.
- **Marks between parts (3):** no mark sits between two operands. Owners come before their parts.
- **Depth (5):** this is the closest rival, because a count sits beside each step. But the count is not the step's depth. Top-level marks can have weight 0, 1, 2 or 3, and the same weight appears at different depths. It says how far the mark reaches over lighter ones.
- **Pile of results (6) and pointers (7):** the stack exists only in the parser, and no mark refers to another place.

What decides ownership is a repeated dot that sets how far a mark reaches, which is way 4.

```json
{"ways": [4], "why": "Each mark's weight is the number of dots repeated after it, and it owns all following lighter marks until one as heavy or heavier appears. The repetition of the dot therefore says how far the mark reaches, for choices, joins, repeats and loops alike.", "nearest": "The dots of Principia Mathematica, where more dots give a wider reach; also close to headings of different sizes, where a bigger heading owns the smaller ones after it until the next of equal or bigger size."}
```